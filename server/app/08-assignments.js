module.exports = (ctx) => {
const { app, authQuery, authenticateToken, authorizeRoles, db } = ctx;

app.get('/api/student/enrolled-batches/:studentId', (req, res) => {
  const studentId = req.params.studentId;
  const query = `
    SELECT ce.*, cb.course_id AS course_id,
       cb.timing_days, cb.start_time, cb.end_time, cb.start_date,
           c.title AS course_title, c.description, c.thumbnail, c.category, c.level,
           u.name AS instructor_name
    FROM course_enrollments ce
    JOIN course_batches cb ON ce.course_batch_id = cb.id
    JOIN courses c ON cb.course_id = c.id
    JOIN users u ON cb.instructor_id = u.id
    WHERE ce.student_id = ?
  `;
  db.query(query, [studentId], (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json(results);
  });
});

app.get('/api/instructor/batches/:instructorId', (req, res) => {
  const instructorId = Number(req.params.instructorId);
  const query = `
    SELECT 
      c.id AS course_id,
      MAX(c.title) AS course_title,
      MAX(c.description) AS description,
      MAX(c.learning_objectives) AS learning_objectives,
      MAX(c.duration) AS duration,
      MAX(c.level) AS level,
      MAX(c.schedule) AS schedule,
      MAX(c.category) AS category,
      MAX(c.thumbnail) AS thumbnail,
      MAX(c.status) AS status,
      COALESCE(GROUP_CONCAT(DISTINCT cb.timing_days SEPARATOR ' | '), 'Awaiting Batch Assignment') AS timing_days,
      COALESCE(GROUP_CONCAT(DISTINCT CONCAT(cb.start_time, ' - ', cb.end_time) SEPARATOR ' | '), 'Not Scheduled Yet') AS start_time,
      COALESCE(GROUP_CONCAT(DISTINCT u_all.name SEPARATOR ', '), MAX(prop.name)) AS assigned_instructors,
      COALESCE(SUM(
        (SELECT COUNT(*) FROM course_enrollments ce WHERE ce.course_batch_id = cb.id AND ce.status = 'Active')
      ), 0) AS active_students_count,
      MAX(cb.id) AS id
    FROM courses c
    LEFT JOIN users prop ON prop.id = c.proposed_by
    LEFT JOIN course_batches cb ON cb.course_id = c.id
    LEFT JOIN batch_instructors bi ON bi.batch_id = cb.id
    LEFT JOIN users u_all ON u_all.id = bi.instructor_id OR u_all.id = cb.instructor_id
    WHERE cb.instructor_id = ? OR bi.instructor_id = ? OR c.proposed_by = ?
    GROUP BY c.id
    ORDER BY c.id DESC;
  `;
  db.query(query, [instructorId, instructorId, instructorId], (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json(results);
  });
});

app.get('/api/instructor/batch-students/:batchId', (req, res) => {
  const batchId = req.params.batchId;
  const query = `
    SELECT u.id, u.name, u.email, u.phone, ce.enrolled_at, ce.status
    FROM course_enrollments ce
    JOIN users u ON ce.student_id = u.id
    WHERE ce.course_batch_id = ? AND ce.status = 'Active'
  `;
  db.query(query, [batchId], (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json(results);
  });
});

app.get('/api/teacher/batch-students/:batchId', (req, res) => {
  const batchId = req.params.batchId;
  const query = `
    SELECT u.id, u.name, u.email, u.phone, ce.enrolled_at, ce.status
    FROM course_enrollments ce
    JOIN users u ON ce.student_id = u.id
    WHERE ce.course_batch_id = ? AND ce.status = 'Active'
    ORDER BY u.name ASC
  `;
  db.query(query, [batchId], (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json(results);
  });
});

// ================= ASSIGNMENTS & ATTENDANCE MODULES =================
// STUDENT - Get Assignments for Active Enrolled Batches
// STUDENT - Get Assignments with Instructor and Submission Status
app.get('/api/student/assignments/:studentId', (req, res) => {
  const studentId = Number(req.params.studentId);

  if (!Number.isInteger(studentId) || studentId <= 0) {
    return res.status(400).json({
      message: 'Invalid student ID'
    });
  }

  const query = `
    SELECT
      a.id,
      a.course_id,
      a.course_batch_id,
      a.title,
      a.instructions,
      a.due_date,
      a.total_marks,

      c.title AS course_title,

      COALESCE(u.name, 'Instructor') AS instructor_name,

      s.id AS submission_id,
      COALESCE(s.status, 'Pending') AS status,
      s.marks_obtained,
      s.feedback

    FROM assignments a

    JOIN course_batches cb
      ON cb.id = a.course_batch_id

    JOIN courses c
      ON c.id = cb.course_id

    LEFT JOIN users u
      ON u.id = cb.instructor_id

    LEFT JOIN (
      SELECT s1.*
      FROM assignment_submissions s1
      INNER JOIN (
        SELECT assignment_id, MAX(id) AS max_id
        FROM assignment_submissions
        WHERE student_id = ?
        GROUP BY assignment_id
      ) latest ON latest.max_id = s1.id
    ) s ON s.assignment_id = a.id

    WHERE LOWER(COALESCE(c.category, '')) NOT LIKE '%quran%'
      AND LOWER(COALESCE(c.title, '')) NOT LIKE '%quran%'
      AND EXISTS (
        SELECT 1
        FROM course_enrollments ce
        WHERE ce.course_batch_id = a.course_batch_id
          AND ce.student_id = ?
          AND ce.status = 'Active'
      )

    ORDER BY a.due_date ASC, a.id DESC
  `;

  db.query(query, [studentId, studentId], (err, results) => {
    if (err) {
      console.error('Student assignments error:', err);

      return res.status(500).json({
        message: 'Failed to load student assignments'
      });
    }

    res.json(results);
  });
});
// TEACHER - Get Assigned Batches for Assignment Creation
app.get('/api/teacher/assignment-batches/:teacherId', (req, res) => {
  const teacherId = Number(req.params.teacherId);

  if (!Number.isInteger(teacherId) || teacherId <= 0) {
    return res.status(400).json({ message: 'Invalid teacher ID' });
  }

  const query = `
    SELECT
      cb.id AS batch_id,
      cb.course_id,
      c.title AS course_title,
      cb.timing_days,
      cb.start_time,
      cb.end_time
    FROM course_batches cb
    JOIN courses c ON c.id = cb.course_id
    WHERE cb.instructor_id = ?
      AND c.status = 'Published'
      AND LOWER(COALESCE(c.category, '')) NOT LIKE '%quran%'
      AND LOWER(COALESCE(c.title, '')) NOT LIKE '%quran%'
    ORDER BY c.title, cb.id
  `;

  db.query(query, [teacherId], (err, results) => {
    if (err) {
      console.error('Assignment batches error:', err);
      return res.status(500).json({
        message: 'Failed to load assigned batches'
      });
    }

    res.json(results);
  });
});

app.get('/api/teacher/assignments/:teacherId', (req, res) => {
  const teacherId = req.params.teacherId;
  const query = `
    SELECT a.*, c.title AS course_title 
    FROM assignments a
    JOIN courses c ON a.course_id = c.id
    WHERE (c.proposed_by = ? OR c.id IN (SELECT course_id FROM course_batches WHERE instructor_id = ?))
      AND LOWER(COALESCE(c.category, '')) NOT LIKE '%quran%'
      AND LOWER(COALESCE(c.title, '')) NOT LIKE '%quran%'
  `;
  db.query(query, [teacherId, teacherId], (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json(results);
  });
});

// TEACHER - Create Assignment for Assigned Batch
app.post('/api/teacher/assignments', (req, res) => {
  const {
    course_batch_id,
    teacher_id,
    title,
    instructions,
    due_date,
    total_marks
  } = req.body;

  const batchId = Number(course_batch_id);
  const teacherId = Number(teacher_id);
  const marks = Number(total_marks);

  if (
    !Number.isInteger(batchId) || batchId <= 0 ||
    !Number.isInteger(teacherId) || teacherId <= 0 ||
    !title?.trim() ||
    !instructions?.trim() ||
    !due_date ||
    !Number.isInteger(marks) || marks <= 0
  ) {
    return res.status(400).json({
      message: 'Please provide valid assignment details.'
    });
  }

  // Verify that teacher is assigned to this batch
  const checkQuery = `
    SELECT cb.course_id
    FROM course_batches cb
    JOIN courses c ON c.id = cb.course_id
    WHERE cb.id = ?
      AND cb.instructor_id = ?
      AND c.status = 'Published'
      AND LOWER(COALESCE(c.category, '')) NOT LIKE '%quran%'
      AND LOWER(COALESCE(c.title, '')) NOT LIKE '%quran%'
  `;

  db.query(checkQuery, [batchId, teacherId], (checkErr, batches) => {
    if (checkErr) {
      return res.status(500).json({ message: 'Database error.' });
    }

    if (batches.length === 0) {
      return res.status(403).json({
        message: 'You are not assigned to this batch.'
      });
    }

    const courseId = batches[0].course_id;

    const insertQuery = `
      INSERT INTO assignments
      (course_id, course_batch_id, title, instructions,
       issue_date, due_date, total_marks)
      VALUES (?, ?, ?, ?, CURDATE(), ?, ?)
    `;

    db.query(
      insertQuery,
      [courseId, batchId, title.trim(), instructions.trim(), due_date, marks],
      (insertErr, result) => {
        if (insertErr) {
          console.error('Assignment creation error:', insertErr);
          return res.status(500).json({
            message: 'Failed to create assignment.'
          });
        }

        res.status(201).json({
          message: 'Assignment created successfully!',
          assignmentId: result.insertId
        });
      }
    );
  });
});

 // TEACHER - View Student Assignment Submissions
app.get('/api/teacher/assignment-submissions/:assignmentId/:teacherId', (req, res) => {
  const assignmentId = Number(req.params.assignmentId);
  const teacherId = Number(req.params.teacherId);

  if (!Number.isInteger(assignmentId) || assignmentId <= 0 ||
      !Number.isInteger(teacherId) || teacherId <= 0) {
    return res.status(400).json({ message: 'Invalid IDs.' });
  }

  const query = `
    SELECT
      s.id AS submission_id,
      s.assignment_id,
      s.student_id,
      u.name AS student_name,
      u.email AS student_email,
      s.submission_text,
      s.file_url,
      s.submitted_at,
      s.marks_obtained,
      s.feedback,
      s.status
    FROM assignment_submissions s
    JOIN assignments a ON a.id = s.assignment_id
    JOIN course_batches cb ON cb.id = a.course_batch_id
    JOIN users u ON u.id = s.student_id
    WHERE s.assignment_id = ?
      AND cb.instructor_id = ?
      AND EXISTS (
        SELECT 1
        FROM course_enrollments ce
        WHERE ce.student_id = s.student_id
          AND ce.course_batch_id = a.course_batch_id
          AND ce.status = 'Active'
      )
    ORDER BY s.submitted_at DESC
  `;

  db.query(query, [assignmentId, teacherId], (err, results) => {
    if (err) {
      console.error('Teacher submissions error:', err);
      return res.status(500).json({
        message: 'Failed to load submissions.'
      });
    }

    res.json(results);
  });
});


/* ==============================================
   INSTRUCTOR — SAVE / UPDATE ASSIGNMENT GRADE
   ============================================== */

app.post(
  "/api/teacher/grade-submission",
  authenticateToken,
  authorizeRoles("instructor"),
  async (req, res) => {
    const assignmentId = Number(req.body?.assignment_id);
    const studentId = Number(req.body?.student_id);
    const teacherId = Number(req.user?.id);
    const marks = Number(req.body?.marks_obtained);
    const feedback = req.body?.feedback;

    if (
      !Number.isSafeInteger(assignmentId) ||
      assignmentId <= 0 ||
      !Number.isSafeInteger(studentId) ||
      studentId <= 0 ||
      !Number.isSafeInteger(teacherId) ||
      teacherId <= 0 ||
      req.body?.marks_obtained === null ||
      req.body?.marks_obtained === "" ||
      !Number.isFinite(marks) ||
      typeof feedback !== "string" ||
      feedback.length > 5000
    ) {
      return res.status(400).json({
        message: "Invalid grading information."
      });
    }

    // Never trust teacher_id supplied by frontend.
    if (
      req.body?.teacher_id !== undefined &&
      Number(req.body.teacher_id) !== teacherId
    ) {
      return res.status(403).json({
        message: "Instructor identity mismatch."
      });
    }

    try {
      const rows = await authQuery(
        `SELECT
           s.id AS submission_id,
           a.total_marks
         FROM assignment_submissions s
         JOIN assignments a
           ON a.id = s.assignment_id
         JOIN course_batches cb
           ON cb.id = a.course_batch_id
         WHERE s.assignment_id = ?
           AND s.student_id = ?
           AND (
             cb.instructor_id = ?
             OR EXISTS (
               SELECT 1
               FROM batch_instructors bi
               WHERE bi.batch_id = cb.id
                 AND bi.instructor_id = ?
             )
           )
           AND EXISTS (
             SELECT 1
             FROM course_enrollments ce
             WHERE ce.course_batch_id = a.course_batch_id
               AND ce.student_id = s.student_id
               AND ce.status = 'Active'
           )
         ORDER BY s.id DESC
         LIMIT 1`,
        [assignmentId, studentId, teacherId, teacherId]
      );

      if (!rows.length) {
        return res.status(404).json({
          message:
            "Submission not found or not assigned to this instructor."
        });
      }

      const submission = rows[0];
      const maximum = Number(submission.total_marks);

      if (
        !Number.isFinite(maximum) ||
        marks < 0 ||
        marks > maximum
      ) {
        return res.status(400).json({
          message: `Marks must be between 0 and ${maximum}.`
        });
      }

      const result = await authQuery(
        `UPDATE assignment_submissions
         SET marks_obtained = ?,
             feedback = ?,
             status = 'Graded'
         WHERE id = ?
           AND assignment_id = ?
           AND student_id = ?`,
        [
          marks,
          feedback.trim(),
          submission.submission_id,
          assignmentId,
          studentId
        ]
      );

      if (result.affectedRows !== 1) {
        return res.status(409).json({
          message: "Grade could not be saved."
        });
      }

      return res.json({
        message: "Grade saved successfully.",
        submission_id: submission.submission_id,
        marks_obtained: marks,
        feedback: feedback.trim(),
        status: "Graded"
      });

    } catch (error) {
      console.error("Assignment grading error:", error);

      return res.status(500).json({
        message: "Unable to save assignment grade."
      });
    }
  }
);


app.get('/api/admin/course-instructors/:courseId', (req, res) => {
  const courseId = req.params.courseId;
  const query = `
    SELECT DISTINCT bi.instructor_id 
    FROM batch_instructors bi
    JOIN course_batches cb ON cb.id = bi.batch_id
    WHERE cb.course_id = ?
    UNION
    SELECT DISTINCT instructor_id 
    FROM course_batches 
    WHERE course_id = ? AND instructor_id IS NOT NULL;
  `;
  db.query(query, [courseId, courseId], (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    const assignedIds = results.map(r => Number(r.instructor_id));
    res.json(assignedIds);
  });
});

// ADMIN - Save or Update Payment Settings
app.put('/api/admin/payment-settings', (req, res) => {
  const {
    payment_method,
    account_title,
    account_number,
    bank_name,
    iban,
    instructions,
    is_active
  } = req.body;

  const allowedMethods = ['Bank Transfer', 'JazzCash', 'Easypaisa'];

  if (
    !allowedMethods.includes(payment_method) ||
    !account_title?.trim() ||
    !account_number?.trim()
  ) {
    return res.status(400).json({
      message: 'Valid payment method, account title and account number are required.'
    });
  }

  const query = `
    INSERT INTO payment_settings
      (payment_method, account_title, account_number,
       bank_name, iban, instructions, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      account_title = VALUES(account_title),
      account_number = VALUES(account_number),
      bank_name = VALUES(bank_name),
      iban = VALUES(iban),
      instructions = VALUES(instructions),
      is_active = VALUES(is_active)
  `;

  db.query(
    query,
    [
      payment_method,
      account_title.trim(),
      account_number.trim(),
      bank_name || null,
      iban || null,
      instructions || null,
      is_active ? 1 : 0
    ],
    (err) => {
      if (err) {
        console.error('Payment settings error:', err);
        return res.status(500).json({ message: 'Failed to save payment settings.' });
      }

      res.json({ message: 'Payment settings saved successfully!' });
    }
  );
});

// ADMIN - Get All Payment Settings
app.get('/api/admin/payment-settings', (req, res) => {
  db.query(
    'SELECT * FROM payment_settings ORDER BY id',
    (err, results) => {
      if (err) return res.status(500).json({ message: 'Database error' });
      res.json(results);
    }
  );
});
// ================= SERVER PORT CONFIGURATION =================

app.get('/api/test-route', (req, res) => {
  res.json({ message: 'Correct backend is running!' });
});
// ADMIN - Get Successfully Enrolled Students of a Course
app.get('/api/admin/course-students/:courseId', (req, res) => {
  const courseId = Number(req.params.courseId);

  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ message: 'Invalid course ID' });
  }

  const query = `
    SELECT
      ce.id AS enrollment_id,
      ce.student_id,
      u.name AS student_name,
      u.email AS student_email,
      ce.status,
      ce.enrolled_at,
      cb.id AS batch_id,
      cb.timing_days,
      cb.start_time,
      cb.end_time,
      inst.name AS instructor_name
    FROM course_enrollments ce
    JOIN users u ON ce.student_id = u.id
    JOIN course_batches cb ON ce.course_batch_id = cb.id
    JOIN users inst ON cb.instructor_id = inst.id
    WHERE cb.course_id = ?
      AND ce.status = 'Active'
    ORDER BY ce.enrolled_at DESC
  `;

  db.query(query, [courseId], (err, results) => {
    if (err) {
      console.error('Enrolled students error:', err);
      return res.status(500).json({
        message: 'Failed to load enrolled students'
      });
    }

    res.json(results);
  });
});

 // ADMIN - Get All Assignments
app.get('/api/admin/assignments', (req, res) => {
  const query = `
    SELECT
      a.id,
      a.course_id,
      a.course_batch_id,
      a.title,
      a.instructions,
      a.issue_date,
      a.due_date,
      a.total_marks,
      c.title AS course_title,
      cb.instructor_id,
      u.name AS instructor_name
    FROM assignments a
    JOIN courses c ON c.id = a.course_id
    LEFT JOIN course_batches cb
      ON cb.id = a.course_batch_id
    LEFT JOIN users u
      ON u.id = cb.instructor_id
    ORDER BY a.issue_date DESC, a.id DESC
  `;

  db.query(query, (err, results) => {
    if (err) {
      console.error('Admin assignments error:', err);
      return res.status(500).json({
        message: 'Failed to load assignments'
      });
    }

    res.json(results);
  });
});


 // ADMIN - Get Assignment Submissions and Grading
app.get('/api/admin/assignment-submissions/:assignmentId', (req, res) => {
  const assignmentId = Number(req.params.assignmentId);

  if (!Number.isInteger(assignmentId) || assignmentId <= 0) {
    return res.status(400).json({
      message: 'Invalid assignment ID'
    });
  }

 const query = `
    SELECT
      u.id AS student_id,
      u.name AS student_name,
      u.email AS student_email,
      s.id AS submission_id,
      s.submission_text,
      s.file_url,
      s.submitted_at,
      COALESCE(s.status, 'Not Submitted') AS status,
      s.marks_obtained,
      s.feedback
    FROM assignments a
    JOIN course_enrollments ce
      ON ce.course_batch_id = a.course_batch_id
      AND ce.status = 'Active'
    JOIN users u
      ON u.id = ce.student_id
    LEFT JOIN (
      SELECT s1.*
      FROM assignment_submissions s1
      INNER JOIN (
        SELECT assignment_id, student_id, MAX(id) AS max_id
        FROM assignment_submissions
        WHERE assignment_id = ?
        GROUP BY assignment_id, student_id
      ) latest ON latest.max_id = s1.id
    ) s ON s.assignment_id = a.id AND s.student_id = ce.student_id
    WHERE a.id = ?
    ORDER BY u.name ASC
  `;

  db.query(query, [assignmentId, assignmentId], (err, results) => {
    if (err) {
      console.error('Admin submissions error:', err);
      return res.status(500).json({
        message: 'Failed to load assignment submissions'
      });
    }

    res.json(results);
  });
});

app.get('/api/teacher/class-schedules/:teacherId', (req, res) => {
  const teacherId = Number(req.params.teacherId);

  if (!Number.isInteger(teacherId) || teacherId <= 0) {
    return res.status(400).json({ message: 'Invalid instructor ID' });
  }
const query = `
    SELECT
      cs.*,
      c.title AS course_title,
      u.id AS student_id,
      u.name AS student_name
    FROM class_schedules cs
    JOIN courses c ON c.id = cs.course_id
    LEFT JOIN class_schedule_students css ON css.class_schedule_id = cs.id
    LEFT JOIN users u ON u.id = css.student_id
    WHERE cs.instructor_id = ?
    ORDER BY cs.session_date DESC, cs.start_time DESC
  `;

  db.query(query, [teacherId], (err, results) => {
    if (err) {
      console.error('Class schedules error:', err);
      return res.status(500).json({
        message: 'Failed to load class schedules'
      });
    }

    res.json(results);
  });
});


app.post('/api/teacher/class-schedule', (req, res) => {
  const {
    course_id,
    course_batch_id,
    instructor_id,
    session_date,
    start_time,
    end_time,
    time_zone,
    meeting_link,
    lesson_topic,
    student_ids,
  } = req.body;

  const courseId = Number(course_id);
  const batchId = Number(course_batch_id);
  const instructorId = Number(instructor_id);
  const cleanTopic =
    typeof lesson_topic === 'string' && lesson_topic.trim()
      ? lesson_topic.trim().slice(0, 255)
      : null;

  if (
    !Number.isInteger(courseId) || courseId <= 0 ||
    !Number.isInteger(batchId) || batchId <= 0 ||
    !Number.isInteger(instructorId) || instructorId <= 0 ||
    !session_date || !start_time || !end_time ||
    !meeting_link
  ) {
    return res.status(400).json({
      message: 'All required class details must be provided'
    });
  }

  if (start_time >= end_time) {
    return res.status(400).json({
      message: 'End time must be after start time'
    });
  }

  try {
    const url = new URL(meeting_link);
    if (!['https:', 'http:'].includes(url.protocol)) {
      throw new Error('Invalid protocol');
    }
  } catch {
    return res.status(400).json({
      message: 'Enter a valid meeting URL'
    });
  }

  const checkQuery = `
    SELECT cb.id
    FROM course_batches cb
    WHERE cb.id = ?
      AND cb.course_id = ?
      AND (
        cb.instructor_id = ?
        OR EXISTS (
          SELECT 1
          FROM batch_instructors bi
          WHERE bi.batch_id = cb.id
            AND bi.instructor_id = ?
        )
      )
    LIMIT 1
  `;

  db.query(
    checkQuery,
    [batchId, courseId, instructorId, instructorId],
    (err, rows) => {
      if (err) {
        console.error('Batch verification error:', err);
        return res.status(500).json({
          message: 'Failed to verify instructor batch'
        });
      }

      if (rows.length === 0) {
        return res.status(403).json({
          message: 'Instructor is not assigned to this batch'
        });
      }

      const validStudentIds = Array.isArray(student_ids)
        ? [...new Set(student_ids.map(Number).filter((id) => Number.isInteger(id) && id > 0))]
        : [];

      if (validStudentIds.length === 0) {
        return res.status(400).json({
          message: 'Please select at least one student for a 1-on-1 class'
        });
      }

      const insertQuery = `
        INSERT INTO class_schedules
          (course_id, course_batch_id, instructor_id,
           session_date, start_time, end_time,
           time_zone, meeting_link, lesson_topic, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Scheduled')
      `;

      const fallbackQuery = `
        INSERT INTO class_schedules
          (course_id, course_batch_id, instructor_id,
           session_date, start_time, end_time,
           time_zone, meeting_link, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Scheduled')
      `;

      const insertOneStudent = (studentId) =>
        new Promise((resolve, reject) => {
          db.query(
            insertQuery,
            [
              courseId,
              batchId,
              instructorId,
              session_date,
              start_time,
              end_time,
              time_zone || 'PKT',
              meeting_link,
              cleanTopic
            ],
            (insertErr, result) => {
              const handleMapping = (scheduleId) => {
                db.query(
                  `INSERT IGNORE INTO class_schedule_students (class_schedule_id, student_id) VALUES (?, ?)`,
                  [scheduleId, studentId],
                  (mapErr) => {
                    if (mapErr) return reject(mapErr);
                    resolve(scheduleId);
                  }
                );
              };

              if (insertErr && insertErr.code === 'ER_BAD_FIELD_ERROR') {
                return db.query(
                  fallbackQuery,
                  [
                    courseId,
                    batchId,
                    instructorId,
                    session_date,
                    start_time,
                    end_time,
                    time_zone || 'PKT',
                    meeting_link
                  ],
                  (fbErr, fbResult) => {
                    if (fbErr) return reject(fbErr);
                    handleMapping(fbResult.insertId);
                  }
                );
              }

              if (insertErr) return reject(insertErr);
              handleMapping(result.insertId);
            }
          );
        });

      Promise.all(validStudentIds.map(insertOneStudent))
        .then((scheduleIds) => {
          res.status(201).json({
            message:
              scheduleIds.length === 1
                ? '1-on-1 class scheduled successfully'
                : `${scheduleIds.length} individual 1-on-1 classes scheduled successfully`,
            schedule_ids: scheduleIds
          });
        })
        .catch((insertAllErr) => {
          console.error('Schedule class error:', insertAllErr);
          res.status(500).json({
            message: 'Failed to schedule online class'
          });
        });
    }
  );
});

app.put('/api/teacher/class-schedule/status/:scheduleId', (req, res) => {
  const scheduleId = Number(req.params.scheduleId);
  const instructorId = Number(req.body.instructor_id);
  const { status } = req.body;

  const allowedStatuses = ['Scheduled', 'Completed', 'Cancelled', 'Rescheduled'];

  if (
    !Number.isInteger(scheduleId) || scheduleId <= 0 ||
    !Number.isInteger(instructorId) || instructorId <= 0 ||
    !allowedStatuses.includes(status)
  ) {
    return res.status(400).json({
      message: 'Invalid schedule, instructor or status'
    });
  }

  const query = `
    UPDATE class_schedules
    SET status = ?
    WHERE id = ?
      AND instructor_id = ?
  `;

  db.query(query, [status, scheduleId, instructorId], (err, result) => {
    if (err) {
      console.error('Class status error:', err);
      return res.status(500).json({
        message: 'Failed to update class status'
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Class not found for this instructor'
      });
    }

    res.json({ message: 'Class status updated successfully' });
  });
});
};
