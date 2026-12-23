module.exports = (ctx) => {
const { app, db } = ctx;

/* ========================================================
   SMART LMS — AUTOMATIC EXAM EXPIRY & RESULT SYNC
   Requires exam_results.source_attempt_id column.
   Uses existing callback-style db.query connection.
   ======================================================== */

const automaticExamQuery = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.query(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });

let automaticExamWorkerRunning = false;

/* ---------- FINALIZE ONE EXPIRED ATTEMPT ---------- */

async function finalizeExpiredAttempt(attemptId) {
  const rows = await automaticExamQuery(
    `SELECT
       a.id,
       a.exam_id,
       a.student_id,
       a.status,
       a.expires_at
     FROM exam_attempts a
     WHERE a.id = ?
       AND a.status = 'InProgress'
       AND a.expires_at <= NOW()
     LIMIT 1`,
    [attemptId]
  );

  if (!rows.length) return false;

  const attempt = rows[0];

  // Automatically grade saved MCQ and True/False answers.
  // BINARY comparison matches existing exact-answer grading.
  await automaticExamQuery(
    `UPDATE exam_answers ans
     JOIN exam_questions q
       ON q.id = ans.question_id
     SET
       ans.marks_awarded = CASE
         WHEN TRIM(COALESCE(ans.answer_text, '')) <> ''
          AND BINARY TRIM(ans.answer_text)
              = BINARY TRIM(COALESCE(q.correct_answer, ''))
         THEN q.marks
         ELSE 0
       END,

       ans.is_correct = CASE
         WHEN TRIM(COALESCE(ans.answer_text, '')) <> ''
          AND BINARY TRIM(ans.answer_text)
              = BINARY TRIM(COALESCE(q.correct_answer, ''))
         THEN 1
         ELSE 0
       END

     WHERE ans.attempt_id = ?
       AND q.exam_id = ?
       AND q.question_type IN ('MCQ', 'TrueFalse')`,
    [attemptId, attempt.exam_id]
  );

  // Unanswered Short Answers are worth zero.
  // Answered Short Answers need instructor review.
  const gradingRows = await automaticExamQuery(
    `SELECT
       COALESCE(
         SUM(
           CASE
             WHEN q.question_type IN ('MCQ', 'TrueFalse')
             THEN COALESCE(ans.marks_awarded, 0)
             ELSE 0
           END
         ), 0
       ) AS objective_score,

       COALESCE(
         SUM(
           CASE
             WHEN q.question_type = 'ShortAnswer'
              AND TRIM(COALESCE(ans.answer_text, '')) <> ''
             THEN 1
             ELSE 0
           END
         ), 0
       ) AS short_answers_to_review,

       COUNT(q.id) AS question_count

     FROM exam_questions q
     LEFT JOIN exam_answers ans
       ON ans.question_id = q.id
      AND ans.attempt_id = ?

     WHERE q.exam_id = ?`,
    [attemptId, attempt.exam_id]
  );

  const grading = gradingRows[0];

  if (!Number(grading.question_count)) {
    console.error(
      'Expired attempt has no questions:',
      attemptId
    );
    return false;
  }

  const pendingManualReview =
    Number(grading.short_answers_to_review) > 0;

  const newStatus = pendingManualReview
    ? 'PendingReview'
    : 'Graded';

  const score = Number(
    Number(grading.objective_score || 0).toFixed(2)
  );

  // Conditional update ensures an already-submitted attempt
  // is not finalized twice.
  const result = await automaticExamQuery(
    `UPDATE exam_attempts
     SET
       status = ?,
       submitted_at = COALESCE(submitted_at, expires_at),
       total_score = ?
     WHERE id = ?
       AND status = 'InProgress'
       AND expires_at <= NOW()`,
    [newStatus, score, attemptId]
  );

  if (result.affectedRows !== 1) return false;

  console.log(
    `[AUTO EXPIRE] Attempt ${attemptId} -> ${newStatus}, score ${score}`
  );

  return true;
}

/* ---------- SYNC LATEST GRADED ATTEMPT ---------- */

async function syncLatestGradedResults() {
  const latestGraded = await automaticExamQuery(
    `SELECT
       a.id AS attempt_id,
       a.exam_id,
       a.student_id,
       a.total_score

     FROM exam_attempts a

     JOIN exams e
       ON e.id = a.exam_id

     WHERE a.status = 'Graded'
       AND e.result_published = 0

       AND NOT EXISTS (
         SELECT 1
         FROM exam_attempts newer
         WHERE newer.exam_id = a.exam_id
           AND newer.student_id = a.student_id
           AND (
             newer.attempt_number > a.attempt_number
             OR (
               newer.attempt_number = a.attempt_number
               AND newer.id > a.id
             )
           )
       )

     ORDER BY a.id DESC
     LIMIT 100`
  );

  for (const attempt of latestGraded) {
    const attemptId = Number(attempt.attempt_id);
    const examId = Number(attempt.exam_id);
    const studentId = Number(attempt.student_id);
    const score = Number(attempt.total_score || 0);

    const existing = await automaticExamQuery(
      `SELECT
         id,
         marks_obtained,
         source_attempt_id
       FROM exam_results
       WHERE exam_id = ?
         AND student_id = ?
       ORDER BY id DESC
       LIMIT 1`,
      [examId, studentId]
    );

    if (!existing.length) {
      await automaticExamQuery(
        `INSERT INTO exam_results (
           exam_id,
           student_id,
           marks_obtained,
           grade,
           feedback,
           status,
           source_attempt_id
         )
         SELECT ?, ?, ?, NULL, NULL, 'Graded', ?
         WHERE NOT EXISTS (
           SELECT 1
           FROM exam_results
           WHERE exam_id = ?
             AND student_id = ?
         )`,
        [
          examId,
          studentId,
          score,
          attemptId,
          examId,
          studentId
        ]
      );

      continue;
    }

    const previous = existing[0];
    const sameAttempt =
      Number(previous.source_attempt_id) === attemptId;

    const sameScore =
      Math.abs(
        Number(previous.marks_obtained || 0) - score
      ) < 0.001;

    if (sameAttempt && sameScore) {
      continue;
    }

    // If only the source tracking was missing and marks are
    // already correct, preserve existing feedback.
    if (sameScore && previous.source_attempt_id == null) {
      await automaticExamQuery(
        `UPDATE exam_results
         SET source_attempt_id = ?,
             status = 'Graded'
         WHERE id = ?`,
        [attemptId, previous.id]
      );

      continue;
    }

    if (sameAttempt) {
      // Same attempt was regraded: preserve instructor feedback.
      await automaticExamQuery(
        `UPDATE exam_results
         SET marks_obtained = ?,
             grade = NULL,
             status = 'Graded'
         WHERE id = ?`,
        [score, previous.id]
      );
    } else {
      // Different attempt: previous feedback must not carry
      // into the student's new result.
      await automaticExamQuery(
        `UPDATE exam_results
         SET marks_obtained = ?,
             grade = NULL,
             feedback = NULL,
             status = 'Graded',
             source_attempt_id = ?
         WHERE id = ?`,
        [
          score,
          attemptId,
          previous.id
        ]
      );
    }

    console.log(
      `[RESULT SYNC] Exam ${examId}, Student ${studentId}, Attempt ${attemptId}`
    );
  }
}

/* ---------- BACKGROUND WORKER ---------- */

async function processExpiredExams() {
  if (automaticExamWorkerRunning) return;

  automaticExamWorkerRunning = true;

  try {
    const expired = await automaticExamQuery(
      `SELECT id
       FROM exam_attempts
       WHERE status = 'InProgress'
         AND expires_at <= NOW()
       ORDER BY expires_at ASC
       LIMIT 50`
    );

    for (const attempt of expired) {
      try {
        await finalizeExpiredAttempt(attempt.id);
      } catch (err) {
        console.error(
          'Automatic expiry failed for attempt',
          attempt.id,
          err
        );
      }
    }

    await syncLatestGradedResults();

  } catch (err) {
    console.error('Automatic exam worker error:', err);

  } finally {
    automaticExamWorkerRunning = false;
  }
}

/* ---------- RUN PERIODICALLY ---------- */

/* ---------- RUN PERIODICALLY ---------- */

// Local server par worker chalega.
// Vercel par background timers disable rahenge.

if (!process.env.VERCEL) {
  setInterval(() => {
    void processExpiredExams();
  }, 15000);

  setTimeout(() => {
    void processExpiredExams();
  }, 3000);
}


/* =====================================================
   INSTRUCTOR — ASSIGNMENT MARKS FOR EXAM RESULTS VIEW
   Read-only: keeps assignment and exam records separate.
   ===================================================== */

app.get(
  '/api/teacher/batches/:batchId/assignment-marks/:teacherId',
  (req, res) => {
    const batchId = Number(req.params.batchId);
    const teacherId = Number(req.params.teacherId);

    if (
      !Number.isSafeInteger(batchId) ||
      batchId <= 0 ||
      !Number.isSafeInteger(teacherId) ||
      teacherId <= 0
    ) {
      return res.status(400).json({
        message: 'Invalid batch or instructor ID.'
      });
    }

    const verifySql = `
      SELECT
        cb.id,
        c.title AS course_title
      FROM course_batches cb
      JOIN courses c
        ON c.id = cb.course_id
      WHERE cb.id = ?
        AND cb.instructor_id = ?
      LIMIT 1
    `;

    db.query(
      verifySql,
      [batchId, teacherId],
      (verifyErr, batches) => {
        if (verifyErr) {
          console.error('Assignment batch verification:', verifyErr);

          return res.status(500).json({
            message: 'Could not verify assignment batch.'
          });
        }

        if (!batches.length) {
          return res.status(403).json({
            message: 'Instructor is not assigned to this batch.'
          });
        }

       const query = `
          SELECT
            a.id AS assignment_id,
            a.title AS assignment_title,
            DATE_FORMAT(a.due_date, '%Y-%m-%d') AS due_date,
            a.total_marks,

            u.id AS student_id,
            u.name AS student_name,
            u.email AS student_email,

            s.id AS submission_id,
            s.marks_obtained,
            s.feedback,

            COALESCE(s.status, 'Pending') AS status

          FROM assignments a

          JOIN course_enrollments ce
            ON ce.course_batch_id = a.course_batch_id
           AND ce.status = 'Active'

          JOIN users u
            ON u.id = ce.student_id
           AND u.role = 'student'

          LEFT JOIN (
            SELECT s1.*
            FROM assignment_submissions s1
            INNER JOIN (
              SELECT assignment_id, student_id, MAX(id) AS max_id
              FROM assignment_submissions
              GROUP BY assignment_id, student_id
            ) latest ON latest.max_id = s1.id
          ) s ON s.assignment_id = a.id AND s.student_id = u.id

          WHERE a.course_batch_id = ?

          ORDER BY
            a.due_date DESC,
            a.id DESC,
            u.name ASC
        `;

        db.query(query, [batchId], (err, rows) => {
          if (err) {
            console.error('Assignment marks loading:', err);

            return res.status(500).json({
              message: 'Failed to load assignment marks.'
            });
          }

          return res.json({
            course_title: batches[0].course_title,
            assignments: rows
          });
        });
      }
    );
  }
);


/* ======================================================
   ADMIN — ALL EXAMS OVERVIEW (READ ONLY)
   ====================================================== */

app.get('/api/admin/exams-overview', (req, res) => {
  const sql = `
    SELECT
      e.id,
      e.title,
      e.exam_type,
      e.exam_mode,
      e.exam_status,
      e.total_marks,
      e.result_published,
      e.course_batch_id,
      DATE_FORMAT(e.exam_date, '%Y-%m-%d') AS exam_date,
      e.start_time,
      e.duration_minutes,
      e.attempt_limit,

      c.title AS course_title,
      u.id AS teacher_id,
      u.name AS teacher_name,

      (
        SELECT COUNT(DISTINCT ce.student_id)
        FROM course_enrollments ce
        WHERE ce.course_batch_id = e.course_batch_id
          AND ce.status = 'Active'
      ) AS enrolled_students,

      (
        SELECT COUNT(*)
        FROM exam_attempts ea
        WHERE ea.exam_id = e.id
          AND ea.status IN (
            'Submitted', 'PendingReview', 'Graded'
          )
      ) AS submitted_attempts,

      (
        SELECT COUNT(*)
        FROM exam_results er
        WHERE er.exam_id = e.id
          AND er.status = 'Graded'
      ) AS graded_results

    FROM exams e
    JOIN courses c ON c.id = e.course_id
    JOIN users u ON u.id = e.teacher_id

    ORDER BY e.exam_date DESC, e.id DESC
    LIMIT 500
  `;

  db.query(sql, (err, rows) => {
    if (err) {
      console.error('Admin exams overview error:', err);

      return res.status(500).json({
        message: 'Failed to load admin exams.'
      });
    }

    const exams = rows.map((exam) => ({
      ...exam,
      enrolled_students: Number(exam.enrolled_students || 0),
      submitted_attempts: Number(exam.submitted_attempts || 0),
      graded_results: Number(exam.graded_results || 0)
    }));

    res.json({
      totalExams: exams.length,
      publishedExams: exams.filter(
        e => e.exam_status === 'Published'
      ).length,
      publishedResults: exams.filter(
        e => Number(e.result_published) === 1
      ).length,
      exams
    });
  });
});


/* ======================================================
   ADMIN — EXAM STUDENT RESULTS & ATTEMPTS (READ ONLY)
   ====================================================== */

/* ======================================================
   ADMIN — EXAM STUDENT RESULTS & ATTEMPTS (READ ONLY)
   ====================================================== */

app.get('/api/admin/exams/:examId/details', (req, res) => {
  const examId = Number(req.params.examId);

  if (!Number.isSafeInteger(examId) || examId <= 0) {
    return res.status(400).json({
      message: 'Invalid exam ID.'
    });
  }

  const examSql = `
    SELECT
      e.id,
      e.title,
      e.exam_type,
      e.exam_mode,
      e.exam_status,
      e.total_marks,
      e.result_published,
      e.course_batch_id,
      DATE_FORMAT(e.exam_date, '%Y-%m-%d') AS exam_date,
      e.start_time,
      e.duration_minutes,
      e.attempt_limit,

      c.title AS course_title,
      u.name AS teacher_name

    FROM exams e
    JOIN courses c ON c.id = e.course_id
    JOIN users u ON u.id = e.teacher_id
    WHERE e.id = ?
    LIMIT 1
  `;

  db.query(examSql, [examId], (examErr, exams) => {
    if (examErr) {
      console.error('Admin exam details error:', examErr);

      return res.status(500).json({
        message: 'Failed to load exam details.',
        error: examErr.sqlMessage || examErr.message
      });
    }

    if (!exams.length) {
      return res.status(404).json({
        message: 'Exam not found.'
      });
    }

    const exam = exams[0];

    const studentsSql = `
      SELECT
        u.id AS student_id,
        u.name AS student_name,
        u.email AS student_email,

        er.id AS result_id,
        er.marks_obtained,
        er.grade,
        er.feedback,
        COALESCE(er.status, 'Pending') AS result_status,

        (
          SELECT COUNT(*)
          FROM exam_attempts ea
          WHERE ea.exam_id = ?
            AND ea.student_id = u.id
        ) AS attempts_used,

        (
          SELECT ea2.status
          FROM exam_attempts ea2
          WHERE ea2.exam_id = ?
            AND ea2.student_id = u.id
          ORDER BY ea2.attempt_number DESC, ea2.id DESC
          LIMIT 1
        ) AS latest_attempt_status

      FROM course_enrollments ce
      JOIN users u
        ON u.id = ce.student_id
       AND u.role = 'student'

      LEFT JOIN exam_results er
        ON er.exam_id = ?
       AND er.student_id = u.id

      WHERE ce.course_batch_id = ?
        AND ce.status = 'Active'

      ORDER BY u.name ASC, u.id ASC, er.id DESC
    `;

    db.query(
      studentsSql,
      [examId, examId, examId, exam.course_batch_id],
      (studentErr, students) => {
        if (studentErr) {
          console.error(
            'Admin exam student details error:',
            studentErr
          );

          return res.status(500).json({
            message: 'Failed to load exam student results.',
            error: studentErr.sqlMessage || studentErr.message
          });
        }

        const dedupedStudents = [];
        const seenStudents = new Set();

        for (const student of students) {
          if (!seenStudents.has(student.student_id)) {
            seenStudents.add(student.student_id);
            dedupedStudents.push(student);
          }
        }

        const attemptsSql = `
          SELECT
            ea.id AS attempt_id,
            ea.student_id,
            u.name AS student_name,
            ea.attempt_number,
            ea.status,
            ea.total_score,
            DATE_FORMAT(ea.started_at, '%Y-%m-%d %H:%i:%s') AS started_at,
            DATE_FORMAT(ea.submitted_at, '%Y-%m-%d %H:%i:%s') AS submitted_at,
            DATE_FORMAT(ea.expires_at, '%Y-%m-%d %H:%i:%s') AS expires_at
          FROM exam_attempts ea
          JOIN users u ON u.id = ea.student_id
          WHERE ea.exam_id = ?
          ORDER BY ea.student_id ASC, ea.attempt_number ASC, ea.id ASC
        `;

        db.query(attemptsSql, [examId], (attErr, attempts) => {
          if (attErr) {
            console.error('Admin exam attempts error:', attErr);

            return res.status(500).json({
              message: 'Failed to load exam student results.',
              error: attErr.sqlMessage || attErr.message
            });
          }

          const attemptMap = new Map();

          for (const attempt of attempts || []) {
            const key = Number(attempt.student_id);
            if (!attemptMap.has(key)) {
              attemptMap.set(key, []);
            }
            attemptMap.get(key).push({
              ...attempt,
              total_score:
                attempt.total_score == null
                  ? null
                  : Number(attempt.total_score)
            });
          }

          const formattedStudents = dedupedStudents.map((student) => ({
            ...student,
            attempts_used: Number(student.attempts_used || 0),
            marks_obtained:
              student.marks_obtained === null || student.marks_obtained === undefined
                ? null
                : Number(student.marks_obtained),
            attempts: attemptMap.get(Number(student.student_id)) || []
          }));

          return res.json({
            exam,
            students: formattedStudents
          });
        });
      }
    );
  });
});


/* ============================================================
   ADMIN REPORTS & ANALYTICS — REAL MYSQL DATA
   GET /api/admin/reports-summary

   Read-only reporting API.
   Existing LMS APIs remain unchanged.
   ============================================================ */

app.get('/api/admin/reports-summary', async (req, res) => {

  // Helper function to execute MySQL queries
  const read = (sql, params = []) =>
    new Promise((resolve, reject) => {
      db.query(
        {
          sql,
          values: params,
          timeout: 10000
        },
        (err, rows) => {
          if (err) {
            reject(err);
          } else {
            resolve(rows);
          }
        }
      );
    });

  try {

    const [
      totals,
      attendance,
      performance,
      courseEnrollments,
      instructorSummary
    ] = await Promise.all([

      // =====================================================
      // 1. OVERALL LMS STATISTICS
      // =====================================================

      read(`
        SELECT

          (
            SELECT COUNT(*)
            FROM users
            WHERE role = 'student'
              AND status = 'approved'
          ) AS totalStudents,

          (
            SELECT COUNT(*)
            FROM users
            WHERE role = 'instructor'
              AND status = 'approved'
          ) AS totalTeachers,

          (
            SELECT COUNT(*)
            FROM courses
            WHERE status = 'Published'
          ) AS activeCourses,

          (
            SELECT COUNT(DISTINCT ce.id)
            FROM course_enrollments ce
            WHERE ce.status = 'Active'
          ) AS activeEnrollments,

          (
            SELECT COUNT(*)
            FROM exams
          ) AS totalExams,

          (
            SELECT COUNT(*)
            FROM exams
            WHERE result_published = 1
          ) AS resultsPublished
      `),


      // =====================================================
      // 2. OVERALL STUDENT ATTENDANCE
      // =====================================================

      read(`
        SELECT
          COUNT(*) AS total,

          COALESCE(
            SUM(
              CASE
                WHEN status = 'Present' THEN 1
                ELSE 0
              END
            ),
            0
          ) AS present

        FROM attendance_records
      `),


      // =====================================================
      // 3. PUBLISHED EXAM PERFORMANCE
      // =====================================================

      read(`
        SELECT

          COUNT(*) AS gradedResults,

          ROUND(
            100 * SUM(er.marks_obtained)
            / NULLIF(SUM(e.total_marks), 0),
            1
          ) AS performancePercentage

        FROM exam_results er

        JOIN exams e
          ON e.id = er.exam_id

        WHERE e.result_published = 1

          AND er.status = 'Graded'

          AND er.marks_obtained IS NOT NULL

          AND e.total_marks > 0

          AND er.id = (
            SELECT MAX(er2.id)
            FROM exam_results er2
            WHERE er2.exam_id = er.exam_id
              AND er2.student_id = er.student_id
          )
      `),


      // =====================================================
      // 4. COURSE ENROLLMENT REPORT
      // =====================================================

      read(`
        SELECT

          c.id AS course_id,

          c.title AS course_title,

          COUNT(DISTINCT cb.id) AS batches,

          COUNT(
            DISTINCT CASE
              WHEN ce.status = 'Active'
              THEN ce.id
            END
          ) AS active_enrollments,

          COUNT(
            DISTINCT CASE
              WHEN ce.status = 'Active'
              THEN ce.student_id
            END
          ) AS unique_students

        FROM courses c

        LEFT JOIN course_batches cb
          ON cb.course_id = c.id

        LEFT JOIN course_enrollments ce
          ON ce.course_batch_id = cb.id

        WHERE c.status = 'Published'

        GROUP BY c.id, c.title

        ORDER BY
          active_enrollments DESC,
          c.title ASC
      `),


      // =====================================================
      // 5. INSTRUCTOR WORKLOAD REPORT
      // =====================================================

      read(`
        SELECT

          u.id AS teacher_id,

          u.name AS teacher_name,

          COUNT(
            DISTINCT cb.course_id
          ) AS assigned_courses,

          COUNT(
            DISTINCT cb.id
          ) AS assigned_batches

        FROM users u

        LEFT JOIN course_batches cb
          ON cb.instructor_id = u.id

        WHERE u.role = 'instructor'
          AND u.status = 'approved'

        GROUP BY u.id, u.name

        ORDER BY
          assigned_courses DESC,
          u.name ASC
      `)

    ]);


    // =====================================================
    // 6. FORMAT MYSQL RESULTS
    // =====================================================

    const t = totals[0] || {};
    const a = attendance[0] || {};
    const p = performance[0] || {};

    const totalRecords = Number(a.total || 0);

    const performancePercentage =
      p.performancePercentage == null
        ? null
        : Number(p.performancePercentage);


    // =====================================================
    // 7. SEND FINAL REPORT DATA
    // =====================================================

    return res.json({

      summary: {

        totalStudents:
          Number(t.totalStudents || 0),

        totalTeachers:
          Number(t.totalTeachers || 0),

        activeCourses:
          Number(t.activeCourses || 0),

        activeEnrollments:
          Number(t.activeEnrollments || 0),

        totalExams:
          Number(t.totalExams || 0),

        resultsPublished:
          Number(t.resultsPublished || 0),

        gradedResults:
          Number(p.gradedResults || 0),

        attendancePercentage:
          totalRecords > 0
            ? Number(
                (
                  Number(a.present || 0) *
                  100 /
                  totalRecords
                ).toFixed(1)
              )
            : null,

        performancePercentage:
          performancePercentage

      },


      // COURSE ENROLLMENT DATA

      courseEnrollments: courseEnrollments.map(
        (row) => ({
          course_id: row.course_id,

          course_title: row.course_title,

          batches:
            Number(row.batches || 0),

          active_enrollments:
            Number(row.active_enrollments || 0),

          unique_students:
            Number(row.unique_students || 0)
        })
      ),


      // INSTRUCTOR REPORT DATA

      instructorSummary: instructorSummary.map(
        (row) => ({
          teacher_id: row.teacher_id,

          teacher_name: row.teacher_name,

          assigned_courses:
            Number(row.assigned_courses || 0),

          assigned_batches:
            Number(row.assigned_batches || 0)
        })
      )

    });

  } catch (err) {

    console.error(
      'Admin reports summary error:',
      err
    );

    return res.status(500).json({
      message:
        'Unable to load reports. Check backend logs.'
    });

  }

});

Object.assign(ctx, { processExpiredExams });
};
