module.exports = (ctx) => {
const { app, db } = ctx;

// ========== INSTRUCTOR - CREATE EXAM ==========

app.post('/api/teacher/exams', (req, res) => {
  const {
    course_id,
    teacher_id,
    title,
    exam_type,
    total_marks,
    exam_date
  } = req.body;

  const courseId = Number(course_id);
  const teacherId = Number(teacher_id);
  const marks = Number(total_marks);

  if (
    !Number.isInteger(courseId) || courseId <= 0 ||
    !Number.isInteger(teacherId) || teacherId <= 0 ||
    !title?.trim() ||
    !['Weekly Test', 'Monthly Test', 'Practice Test'].includes(exam_type) ||
    !Number.isInteger(marks) || marks <= 0 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(exam_date || '')
  ) {
    return res.status(400).json({
      message: 'Please provide valid exam details.'
    });
  }

  // Find instructor's assigned batch for this course
  const checkQuery = `
    SELECT cb.id AS batch_id
    FROM course_batches cb
    JOIN courses c ON c.id = cb.course_id
    WHERE cb.course_id = ?
      AND cb.instructor_id = ?
      AND c.status = 'Published'
    ORDER BY cb.id ASC
  `;

  db.query(checkQuery, [courseId, teacherId], (err, batches) => {
    if (err) {
      console.error('Exam batch check error:', err);
      return res.status(500).json({
        message: 'Database error.'
      });
    }

    if (batches.length === 0) {
      return res.status(403).json({
        message: 'You are not assigned to this course.'
      });
    }

    // Avoid assigning the exam to an arbitrary batch
    if (batches.length > 1) {
      return res.status(400).json({
        message: 'Multiple batches found. Please select a batch before creating an exam.'
      });
    }

    const batchId = batches[0].batch_id;

    const insertQuery = `
      INSERT INTO exams
      (
        course_id,
        course_batch_id,
        teacher_id,
        title,
        exam_type,
        total_marks,
        exam_date,
        exam_mode,
        attempt_limit,
        result_published
      )
      
VALUES (?, ?, ?, ?, ?, ?, ?, 'Online', 1, 0)

    `;

    db.query(
      insertQuery,
      [
        courseId,
        batchId,
        teacherId,
        title.trim(),
        exam_type,
        marks,
        exam_date
      ],
      (insertErr, result) => {
        if (insertErr) {
          console.error('Create exam error:', insertErr);
          return res.status(500).json({
            message: 'Failed to create exam.'
          });
        }

        res.status(201).json({
          message: 'Exam created successfully!',
          exam_id: result.insertId,
          course_batch_id: batchId
        });
      }
    );
  });
});

// ========== INSTRUCTOR - GET CREATED EXAMS ==========

// ========== INSTRUCTOR - GET CREATED EXAMS ==========

// ========== INSTRUCTOR - GET CREATED EXAMS ==========

app.get('/api/teacher/exams/:teacherId', (req, res) => {
  const teacherId = Number(req.params.teacherId);
  const page = Number(req.query.page || 1);
  const limit = Math.min(50, Number(req.query.limit || 20));

  if (
    !Number.isSafeInteger(teacherId) || teacherId <= 0 ||
    !Number.isSafeInteger(page) || page < 1 ||
    !Number.isSafeInteger(limit) || limit < 1
  ) {
    return res.status(400).json({
      message: 'Invalid request parameters.'
    });
  }

  const offset = (page - 1) * limit;

  const query = `
    SELECT
      e.id,
      e.course_id,
      e.course_batch_id,
      e.teacher_id,
      e.title,
      e.exam_type,
      e.total_marks,
      DATE_FORMAT(e.exam_date, '%Y-%m-%d') AS exam_date,
      e.result_published,
      e.exam_status,
      e.exam_mode,
      e.duration_minutes,
      e.start_time,
      e.attempt_limit,
      c.title AS course_title
    FROM exams e
    JOIN courses c ON c.id = e.course_id
    JOIN course_batches cb ON cb.id = e.course_batch_id
    WHERE e.id IN (
      SELECT DISTINCT e2.id
      FROM exams e2
      JOIN courses c2 ON c2.id = e2.course_id
      JOIN course_batches cb2 ON cb2.id = e2.course_batch_id
      LEFT JOIN batch_instructors bi2 ON bi2.batch_id = cb2.id
      WHERE e2.teacher_id = ?
         OR cb2.instructor_id = ?
         OR bi2.instructor_id = ?
         OR c2.proposed_by = ?
    )
    ORDER BY e.id DESC
    LIMIT ? OFFSET ?
  `;

  db.query(
    query,
    [teacherId, teacherId, teacherId, teacherId, limit, offset],
    (err, results) => {
      if (err) {
        console.error('Get instructor exams error:', err);
        return res.status(500).json({
          message: 'Failed to fetch exams.',
          error: err.sqlMessage || err.message
        });
      }

      res.json(results);
    }
  );
});
// ========== INSTRUCTOR - GET EXAM STUDENTS & RESULTS ==========

app.get('/api/teacher/exam-results/:examId/:teacherId', (req, res) => {
  const examId = Number(req.params.examId);
  const teacherId = Number(req.params.teacherId);

  if (
    !Number.isSafeInteger(examId) || examId <= 0 ||
    !Number.isSafeInteger(teacherId) || teacherId <= 0
  ) {
    return res.status(400).json({
      message: 'Invalid exam or instructor ID.'
    });
  }

  const checkQuery = `
    SELECT e.id, e.course_batch_id
    FROM exams e
    JOIN course_batches cb ON cb.id = e.course_batch_id
    LEFT JOIN batch_instructors bi ON bi.batch_id = cb.id
    WHERE e.id = ?
      AND (
        e.teacher_id = ?
        OR cb.instructor_id = ?
        OR bi.instructor_id = ?
      )
    LIMIT 1
  `;

  db.query(
    checkQuery,
    [examId, teacherId, teacherId, teacherId],
    (checkErr, exams) => {
      if (checkErr) {
        console.error('Exam verification error:', checkErr);
        return res.status(500).json({
          message: 'Database error.',
          error: checkErr.sqlMessage || checkErr.message
        });
      }

      if (!exams.length) {
        return res.status(403).json({
          message: 'Exam not found or instructor not authorized.'
        });
      }

      const batchId = exams[0].course_batch_id;

      const query = `
        SELECT
          u.id AS student_id,
          u.name AS student_name,
          u.email AS student_email,

          er.id AS result_id,
          er.marks_obtained,
          er.grade,
          er.feedback,

          COALESCE(er.status, 'Pending') AS status

        FROM course_enrollments ce

        JOIN users u
          ON u.id = ce.student_id

        LEFT JOIN exam_results er
          ON er.exam_id = ?
         AND er.student_id = u.id

        WHERE ce.course_batch_id = ?
          AND ce.status = 'Active'
          AND u.role = 'student'

        ORDER BY u.id DESC, u.name ASC
      `;

      db.query(query, [examId, batchId], (err, results) => {
        if (err) {
          console.error('Exam students error:', err);

          return res.status(500).json({
            message: 'Failed to load exam students.',
            error: err.sqlMessage || err.message
          });
        }

        const deduped = [];
        const seenStudents = new Set();

        for (const row of results) {
          if (!seenStudents.has(row.student_id)) {
            seenStudents.add(row.student_id);
            deduped.push(row);
          }
        }

        deduped.sort((a, b) =>
          String(a.student_name || '').localeCompare(
            String(b.student_name || '')
          )
        );

        res.json(deduped);
      });
    }
  );
});

// ========== INSTRUCTOR - ADD EXAM QUESTION ==========

app.post('/api/teacher/exam-questions', (req, res) => {
  const {
    exam_id,
    teacher_id,
    question_text,
    question_type,
    options,
    correct_answer,
    marks
  } = req.body;

  const examId = Number(exam_id);
  const teacherId = Number(teacher_id);
  const questionMarks = Number(marks);

  if (
    !Number.isInteger(examId) || examId <= 0 ||
    !Number.isInteger(teacherId) || teacherId <= 0 ||
    typeof question_text !== 'string' ||
    !question_text.trim() ||
    !['MCQ', 'TrueFalse', 'ShortAnswer'].includes(question_type) ||
    !Number.isFinite(questionMarks) || questionMarks <= 0
  ) {
    return res.status(400).json({
      message: 'Please provide valid question details.'
    });
  }

  if (
  question_type === 'MCQ' &&
  (
    !Array.isArray(options) ||
    options.length !== 4 ||
    !options.every(o => typeof o === 'string' && o.trim()) ||
    !['0', '1', '2', '3'].includes(String(correct_answer))
  )
) {
  return res.status(400).json({
    message: 'MCQ requires 4 options and a valid correct answer.'
  });
}

  if (question_type === 'TrueFalse' &&
      !['True', 'False'].includes(correct_answer)) {
    return res.status(400).json({
      message: 'Please select True or False.'
    });
  }

  // Verify instructor ownership and check marks
  const checkQuery = `
    SELECT e.id, e.total_marks, e.result_published,
           COALESCE(SUM(q.marks), 0) AS used_marks
    FROM exams e
    JOIN course_batches cb ON cb.id = e.course_batch_id
    LEFT JOIN exam_questions q ON q.exam_id = e.id
    WHERE e.id = ?
      AND e.teacher_id = ?
      AND cb.instructor_id = ?
    GROUP BY e.id, e.total_marks, e.result_published
  `;

  db.query(checkQuery, [examId, teacherId, teacherId], (err, exams) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: 'Database error.' });
    }

    if (!exams.length) {
      return res.status(403).json({
        message: 'Exam not found or instructor not assigned.'
      });
    }

    const exam = exams[0];

    if (exam.result_published) {
      return res.status(400).json({
        message: 'Cannot modify questions after results are published.'
      });
    }

    if (Number(exam.used_marks) + questionMarks > Number(exam.total_marks)) {
      return res.status(400).json({
        message: 'Question marks exceed total exam marks.'
      });
    }

    const insertQuery = `
      INSERT INTO exam_questions
      (exam_id, question_text, question_type,
       options, correct_answer, marks)
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.query(
      insertQuery,
      [
        examId,
        question_text.trim(),
        question_type,
        question_type === 'MCQ' ? JSON.stringify(options) : null,
        question_type === 'ShortAnswer'
          ? (correct_answer || null)
          : correct_answer,
        questionMarks
      ],
      (insertErr, result) => {
        if (insertErr) {
          console.error(insertErr);
          return res.status(500).json({
            message: 'Failed to save question.'
          });
        }

        res.status(201).json({
          message: 'Question added successfully!',
          question_id: result.insertId
        });
      }
    );
  });
});

// ========== INSTRUCTOR - GET EXAM QUESTIONS ==========

app.get('/api/teacher/exam-questions/:examId/:teacherId', (req, res) => {
  const examId = Number(req.params.examId);
  const teacherId = Number(req.params.teacherId);

  if (
    !Number.isInteger(examId) || examId <= 0 ||
    !Number.isInteger(teacherId) || teacherId <= 0
  ) {
    return res.status(400).json({
      message: 'Invalid exam or instructor ID.'
    });
  }

  const query = `
    SELECT
      q.id,
      q.exam_id,
      q.question_text,
      q.question_type,
      q.options,
      q.correct_answer,
      q.marks
    FROM exam_questions q
    JOIN exams e ON e.id = q.exam_id
    JOIN course_batches cb ON cb.id = e.course_batch_id
    WHERE q.exam_id = ?
      AND e.teacher_id = ?
      AND cb.instructor_id = ?
    ORDER BY q.id ASC
    LIMIT 100
  `;

  db.query(query, [examId, teacherId, teacherId], (err, results) => {
    if (err) {
      console.error('Question fetch error:', err);
      return res.status(500).json({
        message: 'Failed to fetch questions.'
      });
    }

    res.json(results);
  });
});

// ========== INSTRUCTOR - UPDATE EXAM SETTINGS ==========

app.put('/api/teacher/exams/:examId/settings', (req, res) => {
  const examId = Number(req.params.examId);
  const teacherId = Number(req.body.teacher_id);

  const {
    exam_mode,
    duration_minutes,
    start_time,
    attempt_limit
  } = req.body;

  const duration = Number(duration_minutes);
  const attempts = Number(attempt_limit);

  if (
    !Number.isSafeInteger(examId) || examId <= 0 ||
    !Number.isSafeInteger(teacherId) || teacherId <= 0 ||
    exam_mode !== 'Online' ||

    !Number.isInteger(attempts) || attempts < 1 ||
    attempts > 10 ||
    (exam_mode === 'Online' &&
      (!Number.isInteger(duration) || duration < 1 ||
       duration > 480 ||
       !/^([01]\d|2[0-3]):[0-5]\d$/.test(start_time || '')))
  ) {
    return res.status(400).json({
      message: 'Invalid exam settings.'
    });
  }

  const query = `
    UPDATE exams e
    JOIN course_batches cb
      ON cb.id = e.course_batch_id
    SET
      e.exam_mode = ?,
      e.duration_minutes = ?,
      e.start_time = ?,
      e.attempt_limit = ?
    WHERE e.id = ?
      AND e.teacher_id = ?
      AND cb.instructor_id = ?
      AND e.exam_status = 'Draft'
      AND NOT EXISTS (
        SELECT 1 FROM exam_attempts a
        WHERE a.exam_id = e.id
      )
  `;

  db.query(
    query,
    [
      exam_mode,
      exam_mode === 'Online' ? duration : null,
      exam_mode === 'Online' ? start_time : null,
      attempts,
      examId,
      teacherId,
      teacherId
    ],
    (err, result) => {
      if (err) {
        console.error('Exam settings error:', err);
        return res.status(500).json({
          message: 'Failed to update exam settings.'
        });
      }

      if (result.affectedRows === 0) {
        return res.status(409).json({
          message: 'Exam not found, already published, or attempts exist.'
        });
      }

      res.json({
        message: 'Exam settings updated successfully!'
      });
    }
  );
});

// ========== INSTRUCTOR - PUBLISH EXAM ==========

app.put('/api/teacher/exams/:examId/publish', (req, res) => {
  const examId = Number(req.params.examId);
  const teacherId = Number(req.body.teacher_id);

  if (
    !Number.isSafeInteger(examId) || examId <= 0 ||
    !Number.isSafeInteger(teacherId) || teacherId <= 0
  ) {
    return res.status(400).json({
      message: 'Invalid exam or instructor ID.'
    });
  }

  const checkQuery = `
    SELECT
      e.id,
      e.total_marks,
      e.exam_status,
      e.exam_mode,
      e.duration_minutes,
      e.start_time,
      e.attempt_limit,
      e.exam_date,
      COUNT(q.id) AS question_count,
      COALESCE(SUM(q.marks), 0) AS allocated_marks,
      (TIMESTAMP(e.exam_date, e.start_time) > NOW())
        AS future_schedule
    FROM exams e
    JOIN course_batches cb
      ON cb.id = e.course_batch_id
    LEFT JOIN exam_questions q
      ON q.exam_id = e.id
    WHERE e.id = ?
      AND e.teacher_id = ?
      AND cb.instructor_id = ?
    GROUP BY
      e.id, e.total_marks, e.exam_status,
      e.exam_mode, e.duration_minutes,
      e.start_time, e.attempt_limit, e.exam_date
  `;

  db.query(checkQuery, [examId, teacherId, teacherId], (err, rows) => {
    if (err) {
      console.error('Publish validation error:', err);
      return res.status(500).json({
        message: 'Database error.'
      });
    }

    if (!rows.length) {
      return res.status(403).json({
        message: 'Exam not found or instructor not assigned.'
      });
    }

    const exam = rows[0];

    if (exam.exam_status !== 'Draft') {
      return res.status(400).json({
        message: 'Exam is already published.'
      });
    }

    if (Number(exam.question_count) === 0) {
      return res.status(400).json({
        message: 'Add questions before publishing.'
      });
    }

    if (
      Math.abs(
        Number(exam.allocated_marks) -
        Number(exam.total_marks)
      ) > 0.001
    ) {
      return res.status(400).json({
        message: 'Question marks must equal total exam marks.'
      });
    }

    if (exam.exam_mode === 'Online') {
      if (
        !exam.duration_minutes ||
        !exam.start_time ||
        Number(exam.attempt_limit) < 1
      ) {
        return res.status(400).json({
          message: 'Complete online exam settings first.'
        });
      }

      if (!Number(exam.future_schedule)) {
        return res.status(400).json({
          message: 'Online exam start date/time must be in the future.'
        });
      }
    }
    
    const updateQuery = `
      UPDATE exams
      SET exam_status = 'Published'
      WHERE id = ?
        AND teacher_id = ?
        AND exam_status = 'Draft'
    `;

    db.query(updateQuery, [examId, teacherId], (updateErr, result) => {
      if (updateErr) {
        return res.status(500).json({
          message: 'Failed to publish exam.'
        });
      }

      if (result.affectedRows === 0) {
        return res.status(409).json({
          message: 'Exam status changed. Refresh and try again.'
        });
      }

      res.json({
        message: 'Exam published successfully!',
        exam_status: 'Published'
      });
    });
  });
});
};
