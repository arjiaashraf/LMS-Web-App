module.exports = (ctx) => {
const { app, db } = ctx;

// ================= STUDENTS MODULE APIs =================

app.get('/api/students', (req, res) => {
  const query = `
    SELECT 
      u.id, u.student_id, u.name, u.email, u.phone, u.family_name, u.age, u.grade,
      COALESCE(NULLIF(enr.enrolled_courses, ''), u.course_class) AS course_class,
      u.whatsapp, u.country, u.state, u.source, u.teams_id,
      COALESCE(NULLIF(enr.total_fee, ''), u.fee) AS fee,
      CASE 
        WHEN enr.active_count > 0 THEN 'Paid'
        WHEN enr.pending_count > 0 THEN 'Pending Verification'
        ELSE COALESCE(NULLIF(u.payment_status, ''), 'Unpaid')
      END AS payment_status,
      u.account_status,
      u.trial_date,
      COALESCE(enr.first_joining_date, NULLIF(u.joining_date, '')) AS joining_date,
      u.profile_photo, u.role, u.status
    FROM users u
    LEFT JOIN (
      SELECT 
        ce.student_id,
        GROUP_CONCAT(DISTINCT c.title ORDER BY ce.enrolled_at ASC SEPARATOR ', ') AS enrolled_courses,
        SUM(CASE WHEN ce.status = 'Active' THEN 1 ELSE 0 END) AS active_count,
        SUM(CASE WHEN ce.status = 'Pending Payment Verification' THEN 1 ELSE 0 END) AS pending_count,
        DATE_FORMAT(MIN(CASE WHEN ce.status = 'Active' THEN ce.enrolled_at END), '%Y-%m-%d') AS first_joining_date,
        SUM(CASE WHEN ce.status = 'Active' THEN COALESCE(c.fee, 0) ELSE 0 END) AS total_fee
      FROM course_enrollments ce
      JOIN course_batches cb ON cb.id = ce.course_batch_id
      JOIN courses c ON c.id = cb.course_id
      WHERE ce.status IN ('Active', 'Pending Payment Verification')
      GROUP BY ce.student_id
    ) enr ON enr.student_id = u.id
    WHERE u.role = 'student' AND u.status = 'approved' AND u.is_deleted = 0
  `;

  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });

    const formattedStudents = results.map(student => ({
      id: student.student_id || ("STU-00" + student.id),
      databaseId: student.id,
      name: student.name,
      email: student.email,
      family_name: student.family_name || "",
      age: student.age || "",
      grade: student.grade || "",
      course_class: student.course_class || "",
      whatsapp: student.whatsapp || student.phone || "",
      country: student.country || "",
      state: student.state || "",
      source: student.source || "",
      teams_id: student.teams_id || "",
      fee: student.fee ? String(student.fee) : "",
      payment_status: student.payment_status || "Unpaid",
      account_status: student.account_status || "Active",
      trial_date: student.trial_date || "",
      joining_date: student.joining_date || "",
      profilePhoto: student.profile_photo || "",
      status: student.account_status || 'Active'
    }));
    res.json(formattedStudents);
  });
});
// STUDENT - Get All Published Courses Catalog
// STUDENT - Get All Published Courses Catalog
app.get('/api/student/courses', (req, res) => {
  const query = `
    SELECT c.*,
           GROUP_CONCAT(DISTINCT inst.name SEPARATOR ', ') AS assigned_instructors
    FROM courses c
    LEFT JOIN course_batches cb ON cb.course_id = c.id
    LEFT JOIN batch_instructors bi ON bi.batch_id = cb.id
    LEFT JOIN users inst ON inst.id = bi.instructor_id OR inst.id = cb.instructor_id
    WHERE LOWER(TRIM(c.status)) = 'published'
    GROUP BY c.id
    ORDER BY c.id DESC
  `;

  db.query(query, (err, results) => {
    if (err) return res.status(500).json({
      message: "Database error",
      error: err
    });

    res.json(results);
  });
});
// STUDENT - Submit or Update Assignment
app.post('/api/student/submit-assignment', (req, res) => {
  const {
    assignment_id,
    student_id,
    submission_text,
    file_url
  } = req.body;

  const assignmentId = Number(assignment_id);
  const studentId = Number(student_id);

  if (
    !Number.isInteger(assignmentId) || assignmentId <= 0 ||
    !Number.isInteger(studentId) || studentId <= 0
  ) {
    return res.status(400).json({
      message: 'Invalid assignment or student ID.'
    });
  }

  if (!submission_text?.trim() && !file_url) {
    return res.status(400).json({
      message: 'Please provide an answer or attach a file.'
    });
  }

  // Check whether student is actively enrolled in the assignment batch
  const checkQuery = `
    SELECT a.id
    FROM assignments a
    JOIN course_batches cb
      ON cb.id = a.course_batch_id
    JOIN courses c
      ON c.id = cb.course_id
    JOIN course_enrollments ce
      ON ce.course_batch_id = a.course_batch_id
    WHERE a.id = ?
      AND ce.student_id = ?
      AND ce.status = 'Active'
      AND LOWER(COALESCE(c.category, '')) NOT LIKE '%quran%'
      AND LOWER(COALESCE(c.title, '')) NOT LIKE '%quran%'
    LIMIT 1
  `;

  db.query(checkQuery, [assignmentId, studentId], (checkErr, results) => {
    if (checkErr) {
      console.error('Submission enrollment check error:', checkErr);
      return res.status(500).json({ message: 'Database error.' });
    }

    if (results.length === 0) {
      return res.status(403).json({
        message: 'You are not enrolled for this assignment.'
      });
    }

    // Check existing submission
    db.query(
      `SELECT id, status
       FROM assignment_submissions
       WHERE assignment_id = ? AND student_id = ?
       LIMIT 1`,
      [assignmentId, studentId],
      (findErr, submissions) => {
        if (findErr) {
          return res.status(500).json({ message: 'Database error.' });
        }

        if (submissions.length > 0) {
          if (submissions[0].status === 'Graded') {
            return res.status(400).json({
              message: 'Graded assignments cannot be updated.'
            });
          }

          const updateQuery = `
            UPDATE assignment_submissions
            SET submission_text = ?,
                file_url = ?,
                submitted_at = CURRENT_TIMESTAMP,
                status = 'Submitted'
            WHERE id = ?
          `;

          return db.query(
            updateQuery,
            [submission_text || '', file_url || null, submissions[0].id],
            (updateErr) => {
              if (updateErr) {
                console.error('Submission update error:', updateErr);
                return res.status(500).json({
                  message: 'Failed to update assignment.'
                });
              }

              res.json({
                message: 'Assignment updated successfully!'
              });
            }
          );
        }

        const insertQuery = `
          INSERT INTO assignment_submissions
          (assignment_id, student_id, submission_text, file_url, status)
          VALUES (?, ?, ?, ?, 'Submitted')
        `;

        db.query(
          insertQuery,
          [assignmentId, studentId, submission_text || '', file_url || null],
          (insertErr) => {
            if (insertErr) {
              console.error('Assignment submission error:', insertErr);
              return res.status(500).json({
                message: 'Failed to submit assignment.'
              });
            }

            res.status(201).json({
              message: 'Assignment submitted successfully!'
            });
          }
        );
      }
    );
  });
});

app.get('/api/student/:id', (req, res) => {
  const studentId = req.params.id;
  const query = `
    SELECT 
      u.id, u.name, u.email, u.phone, u.family_name, u.age, u.grade,
      COALESCE(NULLIF(enr.enrolled_courses, ''), u.course_class) AS course_class,
      u.whatsapp, u.country, u.state, u.source,
      COALESCE(enr.first_joining_date, NULLIF(u.joining_date, '')) AS joining_date,
      CASE 
        WHEN enr.active_count > 0 THEN 'Paid'
        WHEN enr.pending_count > 0 THEN 'Pending Verification'
        ELSE COALESCE(NULLIF(u.payment_status, ''), 'Unpaid')
      END AS payment_status,
      u.profile_photo, u.role, u.status
    FROM users u
    LEFT JOIN (
      SELECT 
        ce.student_id,
        GROUP_CONCAT(DISTINCT c.title ORDER BY ce.enrolled_at ASC SEPARATOR ', ') AS enrolled_courses,
        SUM(CASE WHEN ce.status = 'Active' THEN 1 ELSE 0 END) AS active_count,
        SUM(CASE WHEN ce.status = 'Pending Payment Verification' THEN 1 ELSE 0 END) AS pending_count,
        DATE_FORMAT(MIN(CASE WHEN ce.status = 'Active' THEN ce.enrolled_at END), '%Y-%m-%d') AS first_joining_date
      FROM course_enrollments ce
      JOIN course_batches cb ON cb.id = ce.course_batch_id
      JOIN courses c ON c.id = cb.course_id
      WHERE ce.student_id = ?
        AND ce.status IN ('Active', 'Pending Payment Verification')
      GROUP BY ce.student_id
    ) enr ON enr.student_id = u.id
    WHERE u.id = ? AND u.role = 'student'
  `;

  db.query(query, [studentId, studentId], (err, results) => {
    if (err || results.length === 0) return res.status(404).json({ message: "Student not found" });
    res.json(results[0]);
  });
});

app.put('/api/student/update-profile/:id', (req, res) => {
  const studentId = req.params.id;
  const {
    name, family_name, age, grade, course_class,
    whatsapp, country, state, source, profile_photo
  } = req.body;

  const query = `
    UPDATE users
    SET name = COALESCE(NULLIF(?, ''), name),
        family_name = ?,
        age = ?,
        grade = ?,
        course_class = ?,
        whatsapp = ?,
        phone = ?,
        country = ?,
        state = ?,
        source = ?,
        profile_photo = ?
    WHERE id = ? AND role = 'student'
  `;
  db.query(
    query,
    [name, family_name, age, grade, course_class, whatsapp, whatsapp, country, state, source, profile_photo, studentId],
    (err) => {
      if (err) return res.status(500).json({ message: "Database error", error: err });
      res.json({ message: 'Profile updated successfully!' });
    }
  );
});

app.put('/api/admin/update-student/:id', (req, res) => {
  const dbId = req.params.id;
  const {
    student_id, name, family_name, age, grade, course_class, whatsapp,
    country, state, source, teams_id, fee, payment_status,
    account_status, trial_date, joining_date
  } = req.body;

  const cleanStudentId =
    typeof student_id === 'string' && student_id.trim()
      ? student_id.trim()
      : null;

  const query = `
    UPDATE users
    SET student_id = COALESCE(?, student_id),
        name = COALESCE(NULLIF(?, ''), name),
        family_name = ?,
        age = ?,
        grade = ?,
        course_class = ?,
        whatsapp = ?,
        phone = ?,
        country = ?,
        state = ?,
        source = ?,
        teams_id = ?,
        fee = ?,
        payment_status = ?,
        account_status = ?,
        trial_date = ?,
        joining_date = ?
    WHERE id = ? AND role = 'student'
  `;

  db.query(
    query,
    [
      cleanStudentId, name, family_name, age, grade, course_class, whatsapp, whatsapp,
      country, state, source, teams_id, fee, payment_status,
      account_status, trial_date, joining_date, dbId
    ],
    (err) => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ message: "This Student ID is already assigned to another student." });
        }
        return res.status(500).json({ message: "Database error", error: err });
      }
      res.json({ message: "Student updated successfully by Admin!" });
    }
  );
});

/* ========== STUDENT DASHBOARD — REAL DATABASE DATA ========== */

app.get('/api/student/dashboard/:id', async (req, res) => {
  const studentId = Number(req.params.id);

  if (!Number.isSafeInteger(studentId) || studentId <= 0) {
    return res.status(400).json({
      message: 'Invalid student ID.'
    });
  }

  const query = (sql, params = []) =>
    new Promise((resolve, reject) => {
      db.query(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });

  try {
    // Student profile
    const students = await query(
      `SELECT id, name, email, cgpa
       FROM users
       WHERE id = ? AND role = 'student'
       LIMIT 1`,
      [studentId]
    );

    if (!students.length) {
      return res.status(404).json({
        message: 'Student not found.'
      });
    }

    const [
      courseRows,
      assignmentRows,
      attendanceRows,
      upcomingAssignments,
      upcomingExams
    ] = await Promise.all([

      // 1. Active enrolled courses
      query(
        `SELECT COUNT(DISTINCT cb.course_id) AS total
         FROM course_enrollments ce
         JOIN course_batches cb
           ON cb.id = ce.course_batch_id
         WHERE ce.student_id = ?
           AND ce.status = 'Active'`,
        [studentId]
      ),

      // 2. Pending assignments
      // 2. Pending assignments (Subject courses only)
      query(
        `SELECT COUNT(*) AS total
         FROM assignments a
         JOIN course_batches cb
           ON cb.id = a.course_batch_id
         JOIN courses c
           ON c.id = cb.course_id
         WHERE LOWER(COALESCE(c.category, '')) NOT LIKE '%quran%'
           AND LOWER(COALESCE(c.title, '')) NOT LIKE '%quran%'
           AND EXISTS (
             SELECT 1
             FROM course_enrollments ce
             WHERE ce.course_batch_id = a.course_batch_id
               AND ce.student_id = ?
               AND ce.status = 'Active'
           )
           AND NOT EXISTS (
             SELECT 1
             FROM assignment_submissions s
             WHERE s.assignment_id = a.id
               AND s.student_id = ?
               AND s.status IN ('Submitted', 'Graded')
           )`,
        [studentId, studentId]
      ),

      // 3. Recorded attendance
      query(
        `SELECT
           COUNT(*) AS total,
           COALESCE(
             SUM(
               CASE WHEN ar.status = 'Present'
               THEN 1 ELSE 0 END
             ), 0
           ) AS present
         FROM attendance_records ar
         JOIN class_schedules cs
           ON cs.id = ar.class_session_id
         WHERE ar.student_id = ?
           AND EXISTS (
             SELECT 1
             FROM course_enrollments ce
             WHERE ce.student_id = ar.student_id
               AND ce.course_batch_id = cs.course_batch_id
               AND ce.status = 'Active'
           )`,
        [studentId]
      ),

      // 4. Upcoming unsubmitted assignments
      query(
        `SELECT
           a.id,
           a.title,
           c.title AS course_title,
           DATE_FORMAT(
             a.due_date, '%Y-%m-%d'
           ) AS due_date
         FROM assignments a
         JOIN course_batches cb
           ON cb.id = a.course_batch_id
         JOIN courses c
           ON c.id = cb.course_id
         WHERE a.due_date >= CURDATE()
           AND LOWER(COALESCE(c.category, '')) NOT LIKE '%quran%'
           AND LOWER(COALESCE(c.title, '')) NOT LIKE '%quran%'
           AND EXISTS (
             SELECT 1
             FROM course_enrollments ce
             WHERE ce.course_batch_id = a.course_batch_id
               AND ce.student_id = ?
               AND ce.status = 'Active'
           )
           AND NOT EXISTS (
             SELECT 1
             FROM assignment_submissions s
             WHERE s.assignment_id = a.id
               AND s.student_id = ?
               AND s.status IN ('Submitted', 'Graded')
           )
         ORDER BY a.due_date ASC, a.id ASC
         LIMIT 5`,
        [studentId, studentId]
      ),

      // 5. Upcoming online exams, including individual extensions
      query(
        `SELECT
           e.id,
           e.title,
           c.title AS course_title,

           DATE_FORMAT(
             COALESCE(
               x.start_at,
               TIMESTAMP(e.exam_date, e.start_time)
             ),
             '%Y-%m-%d'
           ) AS exam_date,

           DATE_FORMAT(
             COALESCE(
               x.start_at,
               TIMESTAMP(e.exam_date, e.start_time)
             ),
             '%H:%i:%s'
           ) AS exam_start_time

         FROM exams e

         JOIN course_batches cb
           ON cb.id = e.course_batch_id

         JOIN courses c
           ON c.id = cb.course_id

         JOIN course_enrollments ce
           ON ce.course_batch_id = cb.id
          AND ce.student_id = ?
          AND ce.status = 'Active'

         LEFT JOIN student_exam_extensions x
           ON x.exam_id = e.id
          AND x.student_id = ce.student_id

         WHERE e.exam_status = 'Published'
           AND e.exam_mode = 'Online'
           AND e.result_published = 0

           AND COALESCE(
             x.start_at,
             TIMESTAMP(e.exam_date, e.start_time)
           ) > NOW()

         ORDER BY
           COALESCE(
             x.start_at,
             TIMESTAMP(e.exam_date, e.start_time)
           ) ASC,
           e.id ASC

         LIMIT 5`,
        [studentId]
      )
    ]);

    const attendanceTotal =
      Number(attendanceRows[0]?.total || 0);

    const attendancePresent =
      Number(attendanceRows[0]?.present || 0);

    const rawCgpa = students[0].cgpa;

    const validCgpa =
      rawCgpa !== null &&
      rawCgpa !== undefined &&
      String(rawCgpa).trim() !== '' &&
      Number.isFinite(Number(rawCgpa)) &&
      Number(rawCgpa) >= 0 &&
      Number(rawCgpa) <= 4;

    return res.json({
      id: students[0].id,
      name: students[0].name,
      email: students[0].email,

      enrolledCoursesCount:
        Number(courseRows[0]?.total || 0),

      pendingAssignmentsCount:
        Number(assignmentRows[0]?.total || 0),

      attendancePercentage:
        attendanceTotal > 0
          ? `${(
              attendancePresent / attendanceTotal * 100
            ).toFixed(1)}%`
          : null,

      cgpa: validCgpa
        ? Number(rawCgpa).toFixed(2)
        : null,

      upcomingAssignments,
      upcomingExams
    });

  } catch (err) {
    console.error('Student dashboard real data error:', err);

    return res.status(500).json({
      message: 'Failed to load student dashboard.'
    });
  }
});
};
