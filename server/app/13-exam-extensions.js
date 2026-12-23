module.exports = (ctx) => {
const { app, db } = ctx;

/* =====================================================
   SMART LMS — INDIVIDUAL EXAM EXTENSIONS AND RETAKES
   Add before app.listen().
   Keep existing Submit Exam API unchanged.
   ===================================================== */

// Helpers for existing callback-based MySQL connection

function examExtensionQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, result) => {
      if (err) reject(err);
      else resolve(result);
    });
  });
}

function examExtensionBegin() {
  return new Promise((resolve, reject) => {
    db.beginTransaction((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function examExtensionCommit() {
  return new Promise((resolve, reject) => {
    db.commit((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function examExtensionRollback() {
  return new Promise((resolve) => {
    db.rollback(() => resolve());
  });
}

function validExamExtensionId(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function validExamExtensionDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2} (?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
  ) {
    return false;
  }

  const datePart = value.slice(0, 10);
  const date = new Date(`${datePart}T12:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === datePart
  );
}

/* =====================================================
   1. INSTRUCTOR — LIST STUDENTS AND EXTENSIONS
   ===================================================== */

app.get(
  "/api/teacher/exams/:examId/extensions/:teacherId",
  async (req, res) => {
    const examId = Number(req.params.examId);
    const teacherId = Number(req.params.teacherId);

    if (
      !validExamExtensionId(examId) ||
      !validExamExtensionId(teacherId)
    ) {
      return res.status(400).json({
        message: "Invalid exam or teacher ID."
      });
    }

    try {
      const exams = await examExtensionQuery(
        `SELECT
           id,
           title,
           exam_mode,
           exam_status,
           result_published,
           attempt_limit,
           course_batch_id
         FROM exams
         WHERE id = ?
           AND teacher_id = ?
         LIMIT 1`,
        [examId, teacherId]
      );

      if (!exams.length) {
        return res.status(403).json({
          message: "Exam not found or access denied."
        });
      }

      const exam = exams[0];

      const students = await examExtensionQuery(
        `SELECT
           u.id AS student_id,
           u.name AS student_name,
           u.email,

           x.id AS extension_id,

           DATE_FORMAT(
             x.start_at, '%Y-%m-%d %H:%i'
           ) AS start_at,

           DATE_FORMAT(
             x.end_at, '%Y-%m-%d %H:%i'
           ) AS end_at,

           x.duration_minutes,
           x.extra_attempts,

           (
             SELECT COUNT(*)
             FROM exam_attempts a
             WHERE a.exam_id = ?
               AND a.student_id = u.id
           ) AS attempt_count,

           (
             SELECT a.status
             FROM exam_attempts a
             WHERE a.exam_id = ?
               AND a.student_id = u.id
             ORDER BY
               a.attempt_number DESC,
               a.id DESC
             LIMIT 1
           ) AS latest_status,

           (
             SELECT er.status
             FROM exam_results er
             WHERE er.exam_id = ?
               AND er.student_id = u.id
             ORDER BY er.id DESC
             LIMIT 1
           ) AS result_status

         FROM course_enrollments ce

         JOIN users u
           ON u.id = ce.student_id

         LEFT JOIN student_exam_extensions x
           ON x.exam_id = ?
          AND x.student_id = u.id

         WHERE ce.course_batch_id = ?
           AND ce.status = 'Active'

         ORDER BY u.name, u.id`,
        [
          examId,
          examId,
          examId,
          examId,
          exam.course_batch_id
        ]
      );

      return res.json({
        exam,
        students
      });
    } catch (err) {
      console.error("Extension list error:", err);

      return res.status(500).json({
        message: "Failed to load exam extensions."
      });
    }
  }
);

/* =====================================================
   2. INSTRUCTOR — GRANT INDIVIDUAL EXTENSION
   ===================================================== */

app.put(
  "/api/teacher/exams/:examId/extensions/:studentId",
  async (req, res) => {
    const examId = Number(req.params.examId);
    const studentId = Number(req.params.studentId);
    const teacherId = Number(req.body?.teacher_id || req.user?.id);

    const startAt = req.body?.start_at;
    const endAt = req.body?.end_at;
    const duration = Number(req.body?.duration_minutes);
    const extraAttempts = Number(req.body?.extra_attempts ?? 0);

    if (
      ![examId, studentId, teacherId].every(validExamExtensionId) ||
      !validExamExtensionDate(startAt) ||
      !validExamExtensionDate(endAt) ||
      !Number.isSafeInteger(duration) ||
      duration < 1 ||
      duration > 480 ||
      !Number.isSafeInteger(extraAttempts) ||
      extraAttempts < 0 ||
      extraAttempts > 3
    ) {
      return res.status(400).json({
        message:
          "Invalid extension. Use valid date/time, duration 1-480 and extra attempts 0-3."
      });
    }

    try {
      const exams = await examExtensionQuery(
        `SELECT
           e.id,
           e.exam_mode,
           e.exam_status,
           e.result_published,
           e.course_batch_id
         FROM exams e
         JOIN course_batches cb
           ON cb.id = e.course_batch_id
         LEFT JOIN batch_instructors bi
           ON bi.batch_id = cb.id
         WHERE e.id = ?
           AND (
             e.teacher_id = ?
             OR cb.instructor_id = ?
             OR bi.instructor_id = ?
           )
         LIMIT 1`,
        [examId, teacherId, teacherId, teacherId]
      );

      if (!exams.length) {
        return res.status(403).json({
          message: "Exam not found or access denied."
        });
      }

      const exam = exams[0];

      if (
        exam.exam_mode !== "Online" ||
        exam.exam_status !== "Published"
      ) {
        return res.status(409).json({
          message: "Only published Online exams support extensions."
        });
      }

      if (Number(exam.result_published) === 1) {
        return res.status(409).json({
          message:
            "Results are already published. This exam cannot be extended."
        });
      }

      const enrolled = await examExtensionQuery(
        `SELECT 1
         FROM course_enrollments
         WHERE student_id = ?
           AND course_batch_id = ?
           AND status = 'Active'
         LIMIT 1`,
        [studentId, exam.course_batch_id]
      );

      if (!enrolled.length) {
        return res.status(403).json({
          message: "Student is not actively enrolled."
        });
      }

      const windows = await examExtensionQuery(
        `SELECT
           TIMESTAMPDIFF(
             MINUTE, ?, ?
           ) AS window_minutes,
           (? > NOW()) AS future_end`,
        [startAt, endAt, endAt]
      );

      const windowMinutes = Number(windows[0].window_minutes);

      if (
        !Number.isFinite(windowMinutes) ||
        windowMinutes < 1 ||
        windowMinutes > 20160 ||
        Number(windows[0].future_end) !== 1
      ) {
        return res.status(400).json({
          message:
            "Closing time must be in the future and after opening time (maximum 14 days)."
        });
      }

      const attempts = await examExtensionQuery(
        `SELECT
           id,
           status,
           attempt_number
         FROM exam_attempts
         WHERE exam_id = ?
           AND student_id = ?
         ORDER BY attempt_number DESC, id DESC
         LIMIT 1`,
        [examId, studentId]
      );

      const existingAttempt = attempts[0];

      if (existingAttempt?.status === "InProgress") {
        return res.status(409).json({
          message:
            "Student has an InProgress attempt. Finalize it before granting a retake."
        });
      }

      // A completed previous attempt needs additional permission.
      if (existingAttempt && extraAttempts < 1) {
        return res.status(409).json({
          message:
            "This student already has an attempt. Allow at least one extra attempt."
        });
      }

      await examExtensionQuery(
        `INSERT INTO student_exam_extensions (
           exam_id,
           student_id,
           teacher_id,
           start_at,
           end_at,
           duration_minutes,
           extra_attempts
         )
         VALUES (?, ?, ?, ?, ?, ?, ?)

         ON DUPLICATE KEY UPDATE
           teacher_id = VALUES(teacher_id),
           start_at = VALUES(start_at),
           end_at = VALUES(end_at),
           duration_minutes = VALUES(duration_minutes),
           extra_attempts = VALUES(extra_attempts)`,
        [
          examId,
          studentId,
          teacherId,
          startAt,
          endAt,
          duration,
          extraAttempts
        ]
      );

      return res.json({
        message: "Student extension saved successfully.",
        exam_id: examId,
        student_id: studentId
      });
    } catch (err) {
      console.error("Extension save error:", err);

      return res.status(500).json({
        message: "Could not save student extension.",
        error: err.sqlMessage || err.message
      });
    }
  }
);


// ========== INSTRUCTOR - DELETE EXAM & RELATED DATA ==========

app.delete('/api/teacher/exams/:examId', (req, res) => {
  const examId = Number(req.params.examId);
  const teacherId = Number(req.body?.teacher_id || req.query?.teacher_id || req.user?.id);

  if (!Number.isSafeInteger(examId) || examId <= 0) {
    return res.status(400).json({
      message: 'Invalid exam ID.'
    });
  }

  const verifySql = `
    SELECT e.id
    FROM exams e
    JOIN course_batches cb
      ON cb.id = e.course_batch_id
    LEFT JOIN courses c
      ON c.id = cb.course_id
    LEFT JOIN batch_instructors bi
      ON bi.batch_id = cb.id
    WHERE e.id = ?
      ${
        Number.isSafeInteger(teacherId) && teacherId > 0
          ? `AND (
               e.teacher_id = ?
               OR cb.instructor_id = ?
               OR bi.instructor_id = ?
               OR c.proposed_by = ?
             )`
          : ''
      }
    LIMIT 1
  `;

  const verifyParams =
    Number.isSafeInteger(teacherId) && teacherId > 0
      ? [examId, teacherId, teacherId, teacherId, teacherId]
      : [examId];

  db.query(verifySql, verifyParams, (verifyErr, rows) => {
    if (verifyErr) {
      console.error('Delete exam verification error:', verifyErr);
      return res.status(500).json({
        message: 'Failed to verify exam.',
        error: verifyErr.sqlMessage || verifyErr.message
      });
    }

    if (!rows.length) {
      return res.status(403).json({
        message: 'Exam not found or access denied.'
      });
    }

    // Delete child records first (answers -> attempts -> results -> extensions -> questions -> exam)
    const deleteAnswersSql = `
      DELETE ans
      FROM exam_answers ans
      JOIN exam_attempts att
        ON att.id = ans.attempt_id
      WHERE att.exam_id = ?
    `;

    db.query(deleteAnswersSql, [examId], (ansErr) => {
      if (ansErr) {
        console.error('Delete exam answers error:', ansErr);
        return res.status(500).json({
          message: 'Failed to delete exam answers.',
          error: ansErr.sqlMessage || ansErr.message
        });
      }

      db.query(
        'DELETE FROM exam_attempts WHERE exam_id = ?',
        [examId],
        (attErr) => {
          if (attErr) {
            console.error('Delete exam attempts error:', attErr);
            return res.status(500).json({
              message: 'Failed to delete exam attempts.',
              error: attErr.sqlMessage || attErr.message
            });
          }

          db.query(
            'DELETE FROM exam_results WHERE exam_id = ?',
            [examId],
            (resErr) => {
              if (resErr) {
                console.error('Delete exam results error:', resErr);
                return res.status(500).json({
                  message: 'Failed to delete exam results.',
                  error: resErr.sqlMessage || resErr.message
                });
              }

              db.query(
                'DELETE FROM student_exam_extensions WHERE exam_id = ?',
                [examId],
                (extErr) => {
                  if (extErr) {
                    console.error('Delete exam extensions error:', extErr);
                    return res.status(500).json({
                      message: 'Failed to delete exam extensions.',
                      error: extErr.sqlMessage || extErr.message
                    });
                  }

                  db.query(
                    'DELETE FROM exam_questions WHERE exam_id = ?',
                    [examId],
                    (qErr) => {
                      if (qErr) {
                        console.error('Delete exam questions error:', qErr);
                        return res.status(500).json({
                          message: 'Failed to delete exam questions.',
                          error: qErr.sqlMessage || qErr.message
                        });
                      }

                      db.query(
                        'DELETE FROM exams WHERE id = ?',
                        [examId],
                        (examDelErr, delResult) => {
                          if (examDelErr || delResult.affectedRows !== 1) {
                            console.error('Delete exam error:', examDelErr);
                            return res.status(500).json({
                              message: 'Failed to delete exam.',
                              error: examDelErr?.sqlMessage || examDelErr?.message
                            });
                          }

                          return res.json({
                            message: 'Exam and all related submissions, marks, and records deleted successfully.',
                            exam_id: examId,
                            deleted: true
                          });
                        }
                      );
                    }
                  );
                }
              );
            }
          );
        }
      );
    });
  });
});
/* =====================================================
   3. STUDENT — START OR RESUME EXAM WITH EXTENSION
   Replaces the previous Start Exam route.
   ===================================================== */

app.post(
  "/api/student/exams/:examId/start",
  async (req, res) => {
    const examId = Number(req.params.examId);
    const studentId = Number(req.body?.student_id);

    if (!Number.isInteger(examId) || examId <= 0 || !Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({
        message: "Invalid exam or student ID."
      });
    }

    try {
      // 1. Get Exam & Enrollment details (without strict NOW() timezone mismatch)
      db.query(
        `SELECT
           e.id,
           e.title,
           e.total_marks,
           e.exam_mode,
           e.exam_status,
           e.result_published,
           e.attempt_limit,
           COALESCE(x.extra_attempts, 0) AS extra_attempts,
           COALESCE(x.duration_minutes, e.duration_minutes) AS allowed_duration,
           DATE_FORMAT(
             COALESCE(
               x.end_at,
               DATE_ADD(TIMESTAMP(e.exam_date, e.start_time), INTERVAL e.duration_minutes MINUTE)
             ),
             '%Y-%m-%d %H:%i:%s'
           ) AS closes_at
         FROM exams e
         JOIN course_enrollments ce
           ON ce.course_batch_id = e.course_batch_id
          AND ce.student_id = ?
          AND ce.status = 'Active'
         LEFT JOIN student_exam_extensions x
           ON x.exam_id = e.id
          AND x.student_id = ?
         WHERE e.id = ?`,
        [studentId, studentId, examId],
        (err, exams) => {
          if (err) {
            return res.status(500).json({ message: "Database error.", error: err.sqlMessage || err.message });
          }

          if (!exams.length) {
            return res.status(403).json({ message: "Exam not found or student not enrolled." });
          }

          const exam = exams[0];

          if (exam.exam_mode !== "Online" || exam.exam_status !== "Published") {
            return res.status(409).json({ message: "Exam is not available for online attempts." });
          }

          if (Number(exam.result_published) === 1) {
            return res.status(409).json({ message: "Exam results have already been published." });
          }

          // 2. Check Exam Questions
          db.query(
            `SELECT COUNT(*) AS question_count, COALESCE(SUM(marks), 0) AS total_question_marks
             FROM exam_questions WHERE exam_id = ?`,
            [examId],
            (qErr, totals) => {
              if (qErr) {
                return res.status(500).json({ message: "Database error.", error: qErr.sqlMessage || qErr.message });
              }

              if (
                Number(totals[0].question_count) === 0 ||
                Math.abs(Number(totals[0].total_question_marks) - Number(exam.total_marks)) > 0.001
              ) {
                return res.status(409).json({ message: "Exam questions are incomplete." });
              }

              // 3. Check Previous Attempts
              db.query(
                `SELECT id, attempt_number, status, UNIX_TIMESTAMP(expires_at) AS expires_unix, UNIX_TIMESTAMP() AS server_now_unix
                 FROM exam_attempts
                 WHERE exam_id = ? AND student_id = ?
                 ORDER BY attempt_number DESC, id DESC LIMIT 1`,
                [examId, studentId],
                (attErr, attempts) => {
                  if (attErr) {
                    return res.status(500).json({ message: "Database error.", error: attErr.sqlMessage || attErr.message });
                  }

                  const previous = attempts[0];

                  if (previous?.status === "InProgress") {
                    const expiry = Number(previous.expires_unix);
                    const now = Number(previous.server_now_unix);

                    if (expiry <= now) {
                      return res.status(409).json({
                        message: "Previous attempt has expired. Finalize it before starting a new attempt.",
                        attempt_id: previous.id
                      });
                    }

                    return res.json({
                      message: "Existing attempt resumed.",
                      attempt_id: previous.id,
                      exam_id: examId,
                      attempt_number: previous.attempt_number,
                      expires_at_unix: expiry,
                      server_now_unix: now,
                      resumed: true
                    });
                  }

                  const nextAttempt = previous ? Number(previous.attempt_number) + 1 : 1;
                  const allowedAttempts = Number(exam.attempt_limit || 1) + Number(exam.extra_attempts || 0);

                  if (nextAttempt > allowedAttempts) {
                    return res.status(409).json({ message: "Maximum exam attempts reached." });
                  }

                  const duration = Number(exam.allowed_duration);
                  if (!Number.isSafeInteger(duration) || duration < 1 || duration > 480) {
                    return res.status(409).json({ message: "Exam duration is invalid." });
                  }

                  // 4. Create New Attempt
                  db.query(
                    `INSERT INTO exam_attempts (exam_id, student_id, attempt_number, started_at, status, expires_at)
                     VALUES (?, ?, ?, NOW(), 'InProgress', LEAST(DATE_ADD(NOW(), INTERVAL ? MINUTE), ?))`,
                    [examId, studentId, nextAttempt, duration, exam.closes_at],
                    (insErr, inserted) => {
                      if (insErr) {
                        if (insErr.code === "ER_DUP_ENTRY") {
                          return res.status(409).json({ message: "Attempt already exists. Refresh and retry." });
                        }
                        return res.status(500).json({ message: "Failed to start examination.", error: insErr.sqlMessage || insErr.message });
                      }

                      db.query(
                        `SELECT id, attempt_number, UNIX_TIMESTAMP(expires_at) AS expires_unix, UNIX_TIMESTAMP() AS server_now_unix
                         FROM exam_attempts WHERE id = ?`,
                        [inserted.insertId],
                        (selErr, created) => {
                          if (selErr || !created.length) {
                            return res.status(500).json({ message: "Failed to retrieve started attempt." });
                          }

                          return res.status(201).json({
                            message: "Exam started successfully.",
                            attempt_id: created[0].id,
                            exam_id: examId,
                            attempt_number: created[0].attempt_number,
                            expires_at_unix: Number(created[0].expires_unix),
                            server_now_unix: Number(created[0].server_now_unix),
                            resumed: false
                          });
                        }
                      );
                    }
                  );
                }
              );
            }
          );
        }
      );
    } catch (err) {
      console.error("Start exam error:", err);
      return res.status(500).json({
        message: "Failed to start examination.",
        error: err.message
      });
    }
  }
);
};
