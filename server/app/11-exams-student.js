module.exports = (ctx) => {
const { app, db } = ctx;

// ========== STUDENT EXAM MODULE ==========


/* =====================================================
   STUDENT EXAMS — ACTIVE ENROLLED BATCHES
   Supports:
   - Original exam schedules
   - Individual student extensions
   - Retake permissions
   - Upcoming / Results filters
   - Pagination
   - Published results and instructor feedback
   ===================================================== */

app.get('/api/student/exams/:studentId', (req, res) => {
  const studentId = Number(req.params.studentId);
  const page = Number(req.query.page || 1);
  const limit = Math.min(50, Number(req.query.limit || 10));
  const filter = req.query.filter || 'all';

  if (
    !Number.isSafeInteger(studentId) ||
    studentId <= 0 ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    !['all', 'upcoming', 'results'].includes(filter)
  ) {
    return res.status(400).json({
      message: 'Invalid request parameters.'
    });
  }

  // SECURITY:
  // Add JWT authentication before production.
  // Verify authenticated user is this student.

  const offset = (page - 1) * limit;

  /* ========== FILTER CONDITIONS ========== */

  let condition = '';

  if (filter === 'upcoming') {
    condition = `
      AND (
        COALESCE(
          x.end_at,
          DATE_ADD(
            TIMESTAMP(e.exam_date, e.start_time),
            INTERVAL e.duration_minutes MINUTE
          )
        ) > NOW()
      )
      AND e.result_published = 0
    `;
  }

  if (filter === 'results') {
    condition = `
      AND e.result_published = 1
      AND er.status = 'Graded'
    `;
  }

  /* ========== COMMON JOIN QUERY ========== */

  const fromQuery = `
    FROM exams e

    JOIN course_batches cb
      ON cb.id = e.course_batch_id

    JOIN courses c
      ON c.id = cb.course_id

    JOIN users i
      ON i.id = cb.instructor_id

    JOIN course_enrollments ce
      ON ce.course_batch_id = cb.id
     AND ce.student_id = ?
     AND ce.status = 'Active'

    /* Individual student extension */
    LEFT JOIN student_exam_extensions x
      ON x.exam_id = e.id
     AND x.student_id = ce.student_id

    /* Latest result for this student and exam */
    LEFT JOIN (
      SELECT er1.*
      FROM exam_results er1
      INNER JOIN (
        SELECT exam_id, student_id, MAX(id) AS max_id
        FROM exam_results
        GROUP BY exam_id, student_id
      ) latest_er ON latest_er.max_id = er1.id
    ) er ON er.exam_id = e.id AND er.student_id = ce.student_id

    WHERE c.status = 'Published'
      AND e.exam_status = 'Published'

    ${condition}
  `;

  /* ========== COUNT EXAMS ========== */

  const countQuery = `
    SELECT COUNT(*) AS total
    ${fromQuery}
  `;

  db.query(countQuery, [studentId], (countErr, countRows) => {
    if (countErr) {
      console.error('Student exam count error:', countErr);

      return res.status(500).json({
        message: 'Failed to count student exams.'
      });
    }

    /* ========== GET EXAMS ========== */

    const query = `
      SELECT
        e.id,
        e.title,
        e.exam_type,

        /* Effective date: extension or original */
        DATE_FORMAT(
          COALESCE(
            DATE(x.start_at),
            e.exam_date
          ),
          '%Y-%m-%d'
        ) AS exam_date,

        e.total_marks,
        e.exam_mode,
        e.result_published,
        e.exam_status,

        /* Effective opening time */
        CASE
          WHEN x.id IS NOT NULL
          THEN DATE_FORMAT(
            x.start_at,
            '%H:%i:%s'
          )
          ELSE TIME_FORMAT(
            e.start_time,
            '%H:%i:%s'
          )
        END AS exam_start_time,

        /* Effective duration */
        COALESCE(
          x.duration_minutes,
          e.duration_minutes
        ) AS duration_minutes,

        /* Original attempts + granted attempts */
        (
          e.attempt_limit +
          COALESCE(x.extra_attempts, 0)
        ) AS attempt_limit,

        /* Individual extension details */
        x.id AS extension_id,

        DATE_FORMAT(
          x.start_at,
          '%Y-%m-%dT%H:%i:%s'
        ) AS extension_start_at,

        DATE_FORMAT(
          x.end_at,
          '%Y-%m-%dT%H:%i:%s'
        ) AS extension_end_at,

        COALESCE(
          x.extra_attempts,
          0
        ) AS extra_attempts,

        /* Course and batch information */
        c.title AS course_title,

        cb.id AS course_batch_id,
        cb.timing_days,

        cb.start_time AS batch_start_time,
        cb.end_time AS batch_end_time,

        i.name AS instructor_name,

        /* Published marks */
        CASE
          WHEN e.result_published = 1
           AND er.status = 'Graded'
          THEN er.marks_obtained
          ELSE NULL
        END AS marks_obtained,

        /* Published grade */
        CASE
          WHEN e.result_published = 1
           AND er.status = 'Graded'
          THEN er.grade
          ELSE NULL
        END AS grade,

        /* Instructor feedback */
        CASE
          WHEN e.result_published = 1
           AND er.status = 'Graded'
          THEN er.feedback
          ELSE NULL
        END AS feedback,

        /* Result status */
        CASE
          WHEN e.result_published = 1
           AND er.status = 'Graded'
          THEN 'Graded'
          ELSE 'Pending'
        END AS result_status

      ${fromQuery}

      ORDER BY
        COALESCE(
          x.start_at,
          TIMESTAMP(e.exam_date, e.start_time)
        ) DESC,
        e.id DESC

      LIMIT ? OFFSET ?
    `;

    db.query(
      query,
      [studentId, limit, offset],
      (err, results) => {
        if (err) {
          console.error('Student exams loading error:', err);

          return res.status(500).json({
            message: 'Failed to load student exams.'
          });
        }

        const total = Number(countRows[0]?.total || 0);

        return res.json({
          exams: results,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(
              1,
              Math.ceil(total / limit)
            )
          }
        });
      }
    );
  });
});

// ========== STUDENT - GET EXAM ATTEMPT QUESTIONS ==========

app.get('/api/student/exam-attempts/:attemptId', (req, res) => {
  const attemptId = Number(req.params.attemptId);
  const studentId = Number(req.query.student_id);

  if (
    !Number.isSafeInteger(attemptId) || attemptId <= 0 ||
    !Number.isSafeInteger(studentId) || studentId <= 0
  ) {
    return res.status(400).json({
      message: 'Invalid attempt or student ID.'
    });
  }

  const attemptQuery = `
    SELECT
      a.id,
      a.exam_id,
      a.attempt_number,
      a.status,
      UNIX_TIMESTAMP(a.expires_at) AS expires_at_unix,
      UNIX_TIMESTAMP() AS server_now_unix,
      e.title AS exam_title,
      e.total_marks,
      e.duration_minutes,
      c.title AS course_title
    FROM exam_attempts a
    JOIN exams e ON e.id = a.exam_id
    JOIN course_batches cb ON cb.id = e.course_batch_id
    JOIN courses c ON c.id = cb.course_id
    JOIN course_enrollments ce
      ON ce.course_batch_id = cb.id
      AND ce.student_id = a.student_id
      AND ce.status = 'Active'
    WHERE a.id = ?
      AND a.student_id = ?
      AND e.exam_status = 'Published'
      AND e.exam_mode = 'Online'
    LIMIT 1
  `;

  db.query(attemptQuery, [attemptId, studentId], (err, attempts) => {
    if (err) {
      console.error('Get exam attempt error:', err);
      return res.status(500).json({
        message: 'Failed to load exam attempt.'
      });
    }

    if (!attempts.length) {
      return res.status(403).json({
        message: 'Attempt not found or access denied.'
      });
    }

    const attempt = attempts[0];

    if (attempt.status !== 'InProgress') {
      return res.status(409).json({
        message: 'This attempt is already submitted.',
        status: attempt.status
      });
    }

    if (
      Number(attempt.server_now_unix) >=
      Number(attempt.expires_at_unix)
    ) {
      return res.status(409).json({
        message: 'Exam time has expired. Submission is required.',
        expired: true
      });
    }

    const questionsQuery = `
      SELECT
        q.id,
        q.question_text,
        q.question_type,
        q.options,
        q.marks,
        ans.answer_text AS saved_answer
      FROM exam_questions q
      LEFT JOIN exam_answers ans
        ON ans.question_id = q.id
        AND ans.attempt_id = ?
      WHERE q.exam_id = ?
      ORDER BY q.id ASC
      LIMIT 200
    `;

    db.query(
      questionsQuery,
      [attemptId, attempt.exam_id],
      (questionErr, questions) => {
        if (questionErr) {
          console.error('Get attempt questions error:', questionErr);
          return res.status(500).json({
            message: 'Failed to load questions.'
          });
        }

        res.json({
          attempt: {
            id: attempt.id,
            exam_id: attempt.exam_id,
            attempt_number: attempt.attempt_number,
            status: attempt.status,
            expires_at_unix: Number(attempt.expires_at_unix),
            server_now_unix: Number(attempt.server_now_unix),
            exam_title: attempt.exam_title,
            course_title: attempt.course_title,
            total_marks: attempt.total_marks,
            duration_minutes: attempt.duration_minutes
          },
          questions
        });
      }
    );
  });
});


/* ========== STUDENT EXAM ANSWER AUTO-SAVE ========== */

app.put('/api/student/exam-attempts/:attemptId/answers', (req, res) => {
  const attemptId = Number(req.params.attemptId);
  const { student_id, question_id, answer_text } = req.body;

  const studentId = Number(student_id);
  const questionId = Number(question_id);

  if (
    !Number.isSafeInteger(attemptId) || attemptId <= 0 ||
    !Number.isSafeInteger(studentId) || studentId <= 0 ||
    !Number.isSafeInteger(questionId) || questionId <= 0 ||
    typeof answer_text !== 'string' ||
    answer_text.length > 10000
  ) {
    return res.status(400).json({
      message: 'Invalid answer data.'
    });
  }

  const attemptQuery = `
    SELECT
      a.id,
      a.exam_id,
      a.status,
      a.expires_at,
      e.exam_status,
      e.exam_mode,
      e.course_batch_id,
      e.exam_date,
      e.start_time,
      UNIX_TIMESTAMP() AS server_now_unix,
      UNIX_TIMESTAMP(a.expires_at) AS expires_at_unix
    FROM exam_attempts a
    JOIN exams e ON e.id = a.exam_id
    JOIN course_enrollments ce
      ON ce.course_batch_id = e.course_batch_id
      AND ce.student_id = a.student_id
      AND ce.status = 'Active'
    WHERE a.id = ?
      AND a.student_id = ?
    LIMIT 1
  `;

  db.query(attemptQuery, [attemptId, studentId], (err, rows) => {
    if (err) {
      console.error('Auto-save attempt error:', err);
      return res.status(500).json({
        message: 'Unable to verify exam attempt.'
      });
    }

    if (!rows.length) {
      return res.status(403).json({
        message: 'Attempt not found or access denied.'
      });
    }

    const attempt = rows[0];

    if (
      attempt.status !== 'InProgress' ||
      attempt.exam_status !== 'Published' ||
      attempt.exam_mode !== 'Online'
    ) {
      return res.status(409).json({
        message: 'This exam attempt cannot accept answers.'
      });
    }

    if (
      !attempt.expires_at_unix ||
      Number(attempt.server_now_unix) >=
      Number(attempt.expires_at_unix)
    ) {
      return res.status(409).json({
        message: 'Exam time has expired.',
        expired: true
      });
    }

    const questionQuery = `
      SELECT id, question_type, options
      FROM exam_questions
      WHERE id = ?
        AND exam_id = ?
      LIMIT 1
    `;

    db.query(
      questionQuery,
      [questionId, attempt.exam_id],
      (questionErr, questions) => {
        if (questionErr) {
          console.error('Auto-save question error:', questionErr);
          return res.status(500).json({
            message: 'Unable to verify question.'
          });
        }

        if (!questions.length) {
          return res.status(404).json({
            message: 'Question not found in this exam.'
          });
        }

        const question = questions[0];
        const answer = answer_text.trim();

        if (question.question_type === 'MCQ' && answer !== '') {
          let options = question.options;

          if (typeof options === 'string') {
            try {
              options = JSON.parse(options);
            } catch {
              return res.status(500).json({
                message: 'Invalid question options.'
              });
            }
          }

          const optionIndex = Number(answer);

          if (
            !Array.isArray(options) ||
            !/^(0|[1-9]\d*)$/.test(answer) ||
            !Number.isSafeInteger(optionIndex) ||
            optionIndex >= options.length
          ) {
            return res.status(400).json({
              message: 'Invalid MCQ option.'
            });
          }
        }

        if (
          question.question_type === 'TrueFalse' &&
          answer !== '' &&
          answer !== 'True' &&
          answer !== 'False'
        ) {
          return res.status(400).json({
            message: 'Answer must be True or False.'
          });
        }

        const saveQuery = `
          INSERT INTO exam_answers (
            attempt_id,
            question_id,
            answer_text,
            marks_awarded,
            is_correct
          )
          VALUES (?, ?, ?, NULL, NULL)
          ON DUPLICATE KEY UPDATE
            answer_text = VALUES(answer_text),
            marks_awarded = NULL,
            is_correct = NULL
        `;

        db.query(
          saveQuery,
          [attemptId, questionId, answer],
          (saveErr) => {
            if (saveErr) {
              console.error('Auto-save answer error:', saveErr);
              return res.status(500).json({
                message: 'Failed to save answer.'
              });
            }

            return res.json({
              message: 'Answer saved successfully.',
              attempt_id: attemptId,
              question_id: questionId,
              saved_answer: answer
            });
          }
        );
      }
    );
  });
});

app.get('/api/debug/database', (req, res) => {
  db.query(
    `SELECT
       DATABASE() AS database_name,
       @@hostname AS mysql_host,
       @@port AS mysql_port,
       CONNECTION_ID() AS connection_id`,
    (err, rows) => {
      if (err) {
        return res.status(500).json({ message: err.message });
      }

      res.json(rows[0]);
    }
  );
});


/* ========== STUDENT EXAM SUBMISSION & GRADING ========== */

app.post('/api/student/exam-attempts/:attemptId/submit', (req, res) => {
  const attemptId = Number(req.params.attemptId);
  const studentId = Number(req.body?.student_id);

  if (
    !Number.isSafeInteger(attemptId) || attemptId <= 0 ||
    !Number.isSafeInteger(studentId) || studentId <= 0
  ) {
    return res.status(400).json({
      message: 'Invalid attempt or student ID.'
    });
  }

  const attemptSql = `
    SELECT
      a.id,
      a.exam_id,
      a.student_id,
      a.status,
      a.total_score,
      e.total_marks,
      e.exam_mode,
      e.exam_status
    FROM exam_attempts a
    JOIN exams e
      ON e.id = a.exam_id
    JOIN course_enrollments ce
      ON ce.student_id = a.student_id
     AND ce.course_batch_id = e.course_batch_id
     AND ce.status = 'Active'
    WHERE a.id = ?
      AND a.student_id = ?
    LIMIT 1
  `;

  db.query(attemptSql, [attemptId, studentId], (err, rows) => {
    if (err) {
      console.error('Submission verification:', err);
      return res.status(500).json({
        message: 'Failed to verify exam attempt.'
      });
    }

    if (rows.length !== 1) {
      return res.status(403).json({
        message: 'Attempt not found or access denied.'
      });
    }

    const attempt = rows[0];

    if (attempt.status !== 'InProgress') {
      return res.json({
        message: 'Exam was already submitted.',
        attempt_id: attemptId,
        status: attempt.status,
        objective_score: Number(attempt.total_score || 0),
        already_submitted: true
      });
    }

    if (
      attempt.exam_mode !== 'Online' ||
      attempt.exam_status !== 'Published'
    ) {
      return res.status(409).json({
        message: 'This attempt cannot be submitted.'
      });
    }

    const answersSql = `
      SELECT
        q.id AS question_id,
        q.question_type,
        q.correct_answer,
        q.marks,
        ans.id AS answer_id,
        ans.answer_text
      FROM exam_questions q
      LEFT JOIN exam_answers ans
        ON ans.question_id = q.id
       AND ans.attempt_id = ?
      WHERE q.exam_id = ?
      ORDER BY q.id
    `;

    db.query(
      answersSql,
      [attemptId, attempt.exam_id],
      (qErr, questions) => {
        if (qErr) {
          console.error('Submission question load:', qErr);
          return res.status(500).json({
            message: 'Could not load answers for grading.'
          });
        }

        if (!questions.length) {
          return res.status(409).json({
            message: 'Exam has no questions.'
          });
        }

        let score = 0;
        let pendingManualReview = false;

        const objectiveUpdates = [];

        for (const question of questions) {
          const answer = String(
            question.answer_text ?? ''
          ).trim();

          if (question.question_type === 'ShortAnswer') {
            if (answer.length > 0) {
              pendingManualReview = true;
            }
            continue;
          }

          if (
            !['MCQ', 'TrueFalse'].includes(question.question_type)
          ) {
            return res.status(500).json({
              message: 'Unknown question type in exam.'
            });
          }

          const correct =
            answer.length > 0 &&
            answer === String(
              question.correct_answer ?? ''
            ).trim();

          const awarded = correct ? Number(question.marks) : 0;

          score += awarded;

          if (question.answer_id !== null) {
            objectiveUpdates.push([
              awarded,
              correct ? 1 : 0,
              question.answer_id
            ]);
          }
        }

        const finalStatus = pendingManualReview
          ? 'PendingReview'
          : 'Graded';

        const finishAttempt = () => {
          db.query(
            `UPDATE exam_attempts
             SET status = ?,
                 submitted_at = NOW(),
                 total_score = ?
             WHERE id = ?
               AND status = 'InProgress'`,
            [
              finalStatus,
              Number(score.toFixed(2)),
              attemptId
            ],
            (finishErr, result) => {
              if (finishErr || result.affectedRows !== 1) {
                console.error(
                  'Attempt finalize error:',
                  finishErr
                );
                return res.status(500).json({
                  message: 'Could not finalize exam.'
                });
              }

              return res.json({
                message: pendingManualReview
                  ? 'Exam submitted. Short answers await instructor review.'
                  : 'Exam submitted and objective questions graded.',
                attempt_id: attemptId,
                status: finalStatus,
                objective_score: Number(score.toFixed(2)),
                total_marks: Number(attempt.total_marks),
                already_submitted: false
              });
            }
          );
        };

        const updateOne = (idx) => {
          if (idx >= objectiveUpdates.length) {
            return finishAttempt();
          }

          db.query(
            `UPDATE exam_answers
             SET marks_awarded = ?,
                 is_correct = ?
             WHERE id = ?`,
            objectiveUpdates[idx],
            (updateErr) => {
              if (updateErr) {
                console.error('Answer grading error:', updateErr);
                return res.status(500).json({
                  message: 'Could not grade exam answers.'
                });
              }

              updateOne(idx + 1);
            }
          );
        };

        updateOne(0);
      }
    );
  });
});

/* ========== INSTRUCTOR: REVIEW SUBMITTED EXAM ========== */

app.get(
  '/api/teacher/exam-attempts/:attemptId/review/:teacherId',
  (req, res) => {
    const attemptId = Number(req.params.attemptId);
    const teacherId = Number(req.params.teacherId);

    if (
      !Number.isSafeInteger(attemptId) || attemptId <= 0 ||
      !Number.isSafeInteger(teacherId) || teacherId <= 0
    ) {
      return res.status(400).json({
        message: 'Invalid request IDs.'
      });
    }

    const attemptSql = `
      SELECT
        a.id,
        a.exam_id,
        a.student_id,
        a.attempt_number,
        a.status,
        a.total_score,
        a.submitted_at,
        e.title AS exam_title,
        e.total_marks,
        u.name AS student_name
      FROM exam_attempts a
      JOIN exams e ON e.id = a.exam_id
      JOIN users u ON u.id = a.student_id
      WHERE a.id = ?
        AND e.teacher_id = ?
        AND a.status IN (
          'Submitted', 'PendingReview', 'Graded'
        )
      LIMIT 1
    `;

    db.query(attemptSql, [attemptId, teacherId], (err, rows) => {
      if (err) {
        console.error('Instructor attempt review error:', err);
        return res.status(500).json({
          message: 'Failed to load submitted attempt.'
        });
      }

      if (!rows.length) {
        return res.status(404).json({
          message: 'Submitted attempt not found.'
        });
      }

      const attempt = rows[0];

      const questionsSql = `
        SELECT
          q.id,
          q.question_text,
          q.question_type,
          q.options,
          q.correct_answer,
          q.marks,
          ans.answer_text AS student_answer,
          ans.marks_awarded,
          ans.is_correct
        FROM exam_questions q
        LEFT JOIN exam_answers ans
          ON ans.attempt_id = ?
         AND ans.question_id = q.id
        WHERE q.exam_id = ?
        ORDER BY q.id
      `;

      db.query(
        questionsSql,
        [attemptId, attempt.exam_id],
        (qErr, questions) => {
          if (qErr) {
            console.error('Review questions error:', qErr);
            return res.status(500).json({
              message: 'Failed to load student answers.'
            });
          }

          res.json({
            attempt,
            questions
          });
        }
      );
    });
  }
);


/* ========== INSTRUCTOR: LIST SUBMITTED ATTEMPTS ========== */

app.get(
  '/api/teacher/exams/:examId/submitted-attempts/:teacherId',
  (req, res) => {
    const examId = Number(req.params.examId);
    const teacherId = Number(req.params.teacherId);

    if (
      !Number.isSafeInteger(examId) || examId <= 0 ||
      !Number.isSafeInteger(teacherId) || teacherId <= 0
    ) {
      return res.status(400).json({
        message: 'Invalid exam or teacher ID.'
      });
    }

    const sql = `
      SELECT
        a.id AS attempt_id,
        a.student_id,
        u.name AS student_name,
        u.email AS student_email,
        a.attempt_number,
        a.status,
        a.total_score,
        a.submitted_at
      FROM exam_attempts a
      JOIN exams e ON e.id = a.exam_id
      JOIN users u ON u.id = a.student_id
      WHERE e.id = ?
        AND e.teacher_id = ?
        AND a.status IN (
          'Submitted', 'PendingReview', 'Graded'
        )
      ORDER BY a.submitted_at DESC, a.id DESC
      LIMIT 100
    `;

    db.query(sql, [examId, teacherId], (err, rows) => {
      if (err) {
        console.error('Submitted attempts list error:', err);
        return res.status(500).json({
          message: 'Failed to load submitted attempts.'
        });
      }

      res.json(rows);
    });
  }
);
};
