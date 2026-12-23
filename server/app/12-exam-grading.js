module.exports = (ctx) => {
const { app, db } = ctx;

/* ==========================================================
   INSTRUCTOR — GRADE SHORT ANSWER (UPDATED)
   - Save question marks
   - Recalculate attempt score
   - Calculate grade automatically
   - Sync latest attempt to exam_results
   - Preserve published results
   - Prevent old retakes overwriting newer attempts
   ========================================================== */

app.put(
  '/api/teacher/exam-attempts/:attemptId/grade-answer',
  (req, res) => {

    const attemptId = Number(req.params.attemptId);
    const teacherId = Number(req.body?.teacher_id);
    const questionId = Number(req.body?.question_id);

    const rawMarks = req.body?.marks_awarded;
    const awarded = Number(rawMarks);

    if (
      !Number.isSafeInteger(attemptId) ||
      attemptId <= 0 ||
      !Number.isSafeInteger(teacherId) ||
      teacherId <= 0 ||
      !Number.isSafeInteger(questionId) ||
      questionId <= 0 ||
      rawMarks === null ||
      rawMarks === undefined ||
      rawMarks === '' ||
      !Number.isFinite(awarded) ||
      awarded < 0
    ) {
      return res.status(400).json({
        message: 'Invalid grading information.'
      });
    }

    const calculateExamGrade = (obtained, maximum) => {

      const total = Number(maximum);
      const marks = Number(obtained);

      if (
        !Number.isFinite(total) ||
        !Number.isFinite(marks) ||
        total <= 0
      ) {
        return null;
      }

      const percentage = (marks / total) * 100;

      if (percentage >= 90) return 'A+';
      if (percentage >= 80) return 'A';
      if (percentage >= 70) return 'B';
      if (percentage >= 60) return 'C';
      if (percentage >= 50) return 'D';

      return 'F';
    };

    const fail = (code, message, extra = {}) => {
      return res.status(code).json({ message, ...extra });
    };

    const verifySql = `
      SELECT
        a.id,
        a.exam_id,
        a.student_id,
        a.status,

        e.result_published,
        e.total_marks AS exam_total_marks,

        q.marks AS question_marks,

        ans.id AS answer_id

      FROM exam_attempts a

      JOIN exams e
        ON e.id = a.exam_id

      JOIN exam_questions q
        ON q.exam_id = a.exam_id
       AND q.id = ?
       AND q.question_type = 'ShortAnswer'

      JOIN exam_answers ans
        ON ans.attempt_id = a.id
       AND ans.question_id = q.id

      WHERE a.id = ?
        AND e.teacher_id = ?

        AND a.status IN (
          'PendingReview',
          'Graded'
        )

        AND TRIM(
          COALESCE(ans.answer_text, '')
        ) <> ''
      LIMIT 1
    `;

    db.query(
      verifySql,
      [questionId, attemptId, teacherId],
      (verifyErr, rows) => {

        if (verifyErr) {
          console.error('Verify answer error:', verifyErr);

          return fail(
            500,
            'Failed to verify answer.',
            { error: verifyErr.sqlMessage || verifyErr.message }
          );
        }

        if (!rows.length) {
          return fail(
            404,
            'Reviewable short answer not found.'
          );
        }

        const row = rows[0];

        if (Number(row.result_published) === 1) {
          return fail(
            409,
            'Published results cannot be changed here.'
          );
        }

        if (awarded > Number(row.question_marks)) {
          return fail(
            400,
            `Marks cannot exceed ${row.question_marks}.`
          );
        }

        const updateAnswerSql = `
          UPDATE exam_answers

          SET
            marks_awarded = ?,
            is_correct = NULL

          WHERE id = ?
        `;

        db.query(
          updateAnswerSql,
          [awarded, row.answer_id],
          (answerErr) => {

            if (answerErr) {
              console.error(
                'Update answer marks error:',
                answerErr
              );

              return fail(
                500,
                'Failed to save answer marks.',
                { error: answerErr.sqlMessage || answerErr.message }
              );
            }

            const sumSql = `
              SELECT

                COALESCE(
                  SUM(ans.marks_awarded),
                  0
                ) AS total_score,

                COALESCE(
                  SUM(
                    CASE
                      WHEN q.question_type = 'ShortAnswer'
                       AND TRIM(
                         COALESCE(ans.answer_text, '')
                       ) <> ''
                       AND ans.marks_awarded IS NULL

                      THEN 1
                      ELSE 0
                    END
                  ),
                  0
                ) AS pending_count

              FROM exam_questions q

              LEFT JOIN exam_answers ans
                ON ans.question_id = q.id
               AND ans.attempt_id = ?

              WHERE q.exam_id = ?
            `;

            db.query(
              sumSql,
              [attemptId, row.exam_id],
              (sumErr, sumRows) => {

                if (sumErr) {
                  console.error(
                    'Calculate total error:',
                    sumErr
                  );

                  return fail(
                    500,
                    'Failed to calculate total marks.',
                    { error: sumErr.sqlMessage || sumErr.message }
                  );
                }

                const total = Number(
                  sumRows[0]?.total_score || 0
                );

                const pending = Number(
                  sumRows[0]?.pending_count || 0
                );

                const status =
                  pending === 0
                    ? 'Graded'
                    : 'PendingReview';

                const grade =
                  status === 'Graded'
                    ? calculateExamGrade(
                        total,
                        row.exam_total_marks
                      )
                    : null;

                if (
                  total > Number(row.exam_total_marks) ||
                  (status === 'Graded' && grade === null)
                ) {
                  return fail(
                    400,
                    'Invalid total score or exam marks.'
                  );
                }

                const updateAttemptSql = `
                  UPDATE exam_attempts

                  SET
                    total_score = ?,
                    status = ?

                  WHERE id = ?
                `;

                db.query(
                  updateAttemptSql,
                  [total, status, attemptId],
                  (attemptErr) => {

                    if (attemptErr) {
                      console.error(
                        'Update attempt error:',
                        attemptErr
                      );

                      return fail(
                        500,
                        'Failed to update exam attempt.',
                        { error: attemptErr.sqlMessage || attemptErr.message }
                      );
                    }

                    const respondSuccess = (
                      syncedToResults = false
                    ) => {
                      return res.json({
                        message:
                          'Marks saved successfully.',

                        attempt_id: attemptId,
                        exam_id: row.exam_id,
                        student_id: row.student_id,

                        total_score: total,
                        total_marks:
                          Number(row.exam_total_marks),

                        grade,
                        status,

                        pending_short_answers: pending,

                        synced_to_results:
                          syncedToResults,

                        result_published: false
                      });
                    };

                    if (status !== 'Graded') {
                      return respondSuccess(false);
                    }

                    const latestAttemptSql = `
                      SELECT
                        id,
                        attempt_number,
                        status

                      FROM exam_attempts

                      WHERE exam_id = ?
                        AND student_id = ?

                      ORDER BY
                        attempt_number DESC,
                        id DESC

                      LIMIT 1
                    `;

                    db.query(
                      latestAttemptSql,
                      [row.exam_id, row.student_id],
                      (latestErr, latestRows) => {

                        if (latestErr) {
                          console.error(
                            'Latest attempt error:',
                            latestErr
                          );

                          return fail(
                            500,
                            'Failed to verify latest attempt.',
                            { error: latestErr.sqlMessage || latestErr.message }
                          );
                        }

                        const latestAttempt =
                          latestRows[0];

                        if (
                          !latestAttempt ||
                          Number(latestAttempt.id) !== attemptId
                        ) {
                          return respondSuccess(false);
                        }

                        const findResultSql = `
                          SELECT
                            id,
                            source_attempt_id

                          FROM exam_results

                          WHERE exam_id = ?
                            AND student_id = ?

                          ORDER BY id DESC

                          LIMIT 1
                        `;

                        db.query(
                          findResultSql,
                          [row.exam_id, row.student_id],
                          (findErr, results) => {

                            if (findErr) {
                              console.error(
                                'Find result error:',
                                findErr
                              );

                              return fail(
                                500,
                                'Failed to check final result.',
                                { error: findErr.sqlMessage || findErr.message }
                              );
                            }

                            const existingResult =
                              results[0] || null;

                            if (existingResult) {

                              const updateResultSql = `
                                UPDATE exam_results

                                SET
                                  marks_obtained = ?,
                                  grade = ?,
                                  status = 'Graded',
                                  source_attempt_id = ?

                                WHERE id = ?
                              `;

                              return db.query(
                                updateResultSql,
                                [
                                  total,
                                  grade,
                                  attemptId,
                                  existingResult.id
                                ],
                                (syncErr) => {

                                  if (syncErr) {
                                    console.error(
                                      'Result sync error:',
                                      syncErr
                                    );

                                    return fail(
                                      500,
                                      'Failed to update final result.',
                                      { error: syncErr.sqlMessage || syncErr.message }
                                    );
                                  }

                                  return respondSuccess(true);
                                }
                              );
                            }

                            const insertResultSql = `
                              INSERT INTO exam_results
                              (
                                exam_id,
                                student_id,
                                marks_obtained,
                                grade,
                                status,
                                source_attempt_id
                              )

                              VALUES (
                                ?, ?, ?, ?, 'Graded', ?
                              )
                            `;

                            db.query(
                              insertResultSql,
                              [
                                row.exam_id,
                                row.student_id,
                                total,
                                grade,
                                attemptId
                              ],
                              (insertErr) => {

                                if (insertErr) {
                                  console.error(
                                    'Insert result error:',
                                    insertErr
                                  );

                                  return fail(
                                    500,
                                    'Failed to create final result.',
                                    { error: insertErr.sqlMessage || insertErr.message }
                                  );
                                }

                                return respondSuccess(true);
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
          }
        );
      }
    );
  }
);
       

/* ========== INSTRUCTOR: SAVE OFFLINE EXAM RESULTS ========== */

app.post('/api/teacher/exam-results', (req, res) => {
  
  return res.status(410).json({
    message:
      "Offline exam marks entry is no longer supported. " +
      "Use online exam attempts and grading."
  });

  const teacherId = Number(req.body?.teacher_id);
  const examId = Number(req.body?.exam_id);
  const results = req.body?.results_data;

  if (
    !Number.isSafeInteger(teacherId) || teacherId <= 0 ||
    !Number.isSafeInteger(examId) || examId <= 0 ||
    !Array.isArray(results) ||
    results.length === 0 ||
    results.length > 500
  ) {
    return res.status(400).json({
      message: 'Invalid exam results data.'
    });
  }

  const studentIds = new Set();

  for (const item of results) {
    const studentId = Number(item?.student_id);
    const marks = item?.marks_obtained;

    if (
      !Number.isSafeInteger(studentId) ||
      studentId <= 0 ||
      studentIds.has(studentId) ||
      (marks !== null &&
        marks !== undefined &&
        marks !== '' &&
        (!Number.isFinite(Number(marks)) || Number(marks) < 0))
    ) {
      return res.status(400).json({
        message: 'Invalid or duplicate student result.'
      });
    }

    studentIds.add(studentId);
  }

  db.beginTransaction((beginErr) => {
    if (beginErr) {
      return res.status(500).json({
        message: 'Could not begin saving results.'
      });
    }

    const fail = (status, message) =>
      db.rollback(() => res.status(status).json({ message }));

    db.query(
      `SELECT id, total_marks, exam_mode, result_published,
              course_batch_id
       FROM exams
       WHERE id = ? AND teacher_id = ?
       FOR UPDATE`,
      [examId, teacherId],
      (examErr, exams) => {
        if (examErr) return fail(500, 'Could not verify exam.');

        if (!exams.length) {
          return fail(403, 'Exam not found or access denied.');
        }

        const exam = exams[0];

        // Online marks must come from graded attempts only.
        if (exam.exam_mode === 'Online') {
          return fail(
            409,
            'Online exam marks are automatically graded. Use Review Student Answers.'
          );
        }

        if (Number(exam.result_published) === 1) {
          return fail(
            409,
            'Published results cannot be edited.'
          );
        }

        for (const item of results) {
          if (
            item.marks_obtained !== null &&
            item.marks_obtained !== undefined &&
            item.marks_obtained !== '' &&
            Number(item.marks_obtained) > Number(exam.total_marks)
          ) {
            return fail(
              400,
              `Marks cannot exceed ${exam.total_marks}.`
            );
          }
        }

        const ids = [...studentIds];

        db.query(
          `SELECT student_id
           FROM course_enrollments
           WHERE course_batch_id = ?
             AND status = 'Active'
             AND student_id IN (?)`,
          [exam.course_batch_id, ids],
          (enrollErr, enrolled) => {
            if (enrollErr) {
              return fail(500, 'Could not verify enrolled students.');
            }

            const allowed = new Set(
              enrolled.map((r) => Number(r.student_id))
            );

            if (ids.some((studentId) => !allowed.has(studentId))) {
              return fail(
                403,
                'One or more students are not actively enrolled.'
              );
            }

            const saveOne = (index) => {
              if (index >= results.length) {
                return db.commit((commitErr) => {
                  if (commitErr) {
                    return db.rollback(() => {
                      res.status(500).json({
                        message: 'Failed to commit results.'
                      });
                    });
                  }

                  return res.json({
                    message: 'Offline exam results saved successfully.',
                    saved: results.length
                  });
                });
              }

              const item = results[index];

              // Blank marks mean this student has not been graded.
              if (
                item.marks_obtained === null ||
                item.marks_obtained === undefined ||
                item.marks_obtained === ''
              ) {
                return saveOne(index + 1);
              }

              db.query(
                `SELECT id
                 FROM exam_results
                 WHERE exam_id = ? AND student_id = ?
                 ORDER BY id DESC LIMIT 1
                 FOR UPDATE`,
                [examId, Number(item.student_id)],
                (findErr, existing) => {
                  if (findErr) {
                    return fail(500, 'Could not check existing result.');
                  }

                  const marks = Number(item.marks_obtained);
                  const grade = String(item.grade || '').slice(0, 5);
                  const feedback = String(item.feedback || '').slice(0, 5000);

                  const hasResult = existing.length > 0;

                  const sql = hasResult
                    ? `UPDATE exam_results
                       SET marks_obtained = ?, grade = ?,
                           feedback = ?, status = 'Graded'
                       WHERE id = ?`
                    : `INSERT INTO exam_results
                       (exam_id, student_id, marks_obtained,
                        grade, feedback, status)
                       VALUES (?, ?, ?, ?, ?, 'Graded')`;

                  const params = hasResult
                    ? [marks, grade, feedback, existing[0].id]
                    : [
                        examId,
                        Number(item.student_id),
                        marks,
                        grade,
                        feedback
                      ];

                  db.query(sql, params, (saveErr) => {
                    if (saveErr) {
                      return fail(500, 'Failed to save student result.');
                    }

                    saveOne(index + 1);
                  });
                }
              );
            };

            saveOne(0);
          }
        );
      }
    );
  });
});


/* ==============================================
   SMART LMS - FEEDBACK AND RESULT PUBLICATION
   ============================================== */

// 1. SAVE INSTRUCTOR FEEDBACK

app.put(
  '/api/teacher/exam-results/:examId/:studentId/feedback',
  (req, res) => {
    const examId = Number(req.params.examId);
    const studentId = Number(req.params.studentId);
    const teacherId = Number(req.body?.teacher_id);
    const feedback = req.body?.feedback;

    if (
      ![examId, studentId, teacherId].every(
        (n) => Number.isSafeInteger(n) && n > 0
      ) ||
      typeof feedback !== 'string' ||
      feedback.length > 2000
    ) {
      return res.status(400).json({
        message: 'Invalid feedback request.'
      });
    }

    const sql = `
      UPDATE exam_results er
      JOIN exams e ON e.id = er.exam_id
      SET er.feedback = ?
      WHERE er.exam_id = ?
        AND er.student_id = ?
        AND er.status = 'Graded'
        AND e.teacher_id = ?
        AND e.exam_mode = 'Online'
        AND e.result_published = 0
    `;

    db.query(
      sql,
      [feedback.trim(), examId, studentId, teacherId],
      (err, result) => {
        if (err) {
          console.error('Save online exam feedback:', err);

          return res.status(500).json({
            message: 'Could not save feedback.'
          });
        }

        if (!result.affectedRows) {
          return res.status(409).json({
            message:
              'Result not graded, not owned, or already published.'
          });
        }

        return res.json({
          message: 'Feedback saved.',
          exam_id: examId,
          student_id: studentId
        });
      }
    );
  }
);


// 2. PUBLISH EXAM RESULTS


/* =====================================================
   SMART LMS — PUBLISH EXAM RESULTS
   Supports:
   - Online and Offline exams
   - Individual extensions / retakes
   - Pending grading checks
   - Latest attempt result synchronization
   - Automatic grade calculation
   ===================================================== */

app.put(
  '/api/teacher/exams/:examId/publish-results',
  (req, res) => {
    const examId = Number(req.params.examId);
    const teacherId = Number(req.body?.teacher_id || req.user?.id);

    if (
      ![examId, teacherId].every(
        n => Number.isSafeInteger(n) && n > 0
      )
    ) {
      return res.status(400).json({
        message: 'Invalid exam or instructor ID.'
      });
    }

    const fail = (status, message, extra = {}) => {
      return res.status(status).json({ message, ...extra });
    };

    /* ========== VERIFY EXAM ========== */

    const verifySql = `
      SELECT
        e.id,
        e.exam_mode,
        e.exam_status,
        e.result_published,
        e.course_batch_id,
        e.exam_date,
        e.start_time,
        e.duration_minutes,
        e.total_marks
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
      LIMIT 1
    `;

    db.query(
      verifySql,
      [examId, teacherId, teacherId, teacherId],
      (examErr, examRows) => {
        if (examErr) {
          console.error('Verify exam:', examErr);

          return fail(
            500,
            'Could not verify exam.',
            { error: examErr.sqlMessage || examErr.message }
          );
        }

        if (examRows.length !== 1) {
          return fail(
            403,
            'Exam not found or access denied.'
          );
        }

        const exam = examRows[0];

        if (exam.exam_mode !== "Online") {
          return fail(
            409,
            "Only Online Exam results can be published."
          );
        }

        if (exam.exam_status !== 'Published') {
          return fail(
            409,
            'Exam must be published first.'
          );
        }

        if (Number(exam.result_published) === 1) {
          return fail(
            409,
            'Results have already been published.'
          );
        }

        if (
          !Number.isFinite(Number(exam.total_marks)) ||
          Number(exam.total_marks) <= 0
        ) {
          return fail(
            409,
            'Exam total marks must be greater than zero.'
          );
        }

        /* ========== CHECK STUDENT EXTENSIONS ========== */

        const extensionSql = `
          SELECT COUNT(*) AS active_extensions

          FROM student_exam_extensions x

          JOIN course_enrollments ce
            ON ce.student_id = x.student_id
           AND ce.course_batch_id = ?
           AND ce.status = 'Active'

          WHERE x.exam_id = ?
            AND x.end_at > NOW()
        `;

        db.query(
          extensionSql,
          [exam.course_batch_id, examId],
          (extensionErr, extensionRows) => {
            if (extensionErr) {
              console.error(
                'Extension verification:',
                extensionErr
              );

              return fail(
                500,
                'Could not verify student extensions.',
                { error: extensionErr.sqlMessage || extensionErr.message }
              );
            }

            if (
              Number(
                extensionRows[0]?.active_extensions || 0
              ) > 0
            ) {
              return fail(
                409,
                'Some students have active or upcoming extensions. Wait until all extension windows end.'
              );
            }

            /* ========== CHECK GRADING ========== */

            const checkSql = `
              SELECT

                (
                  SELECT COUNT(*)
                  FROM exam_attempts a
                  WHERE a.exam_id = ?
                    AND a.status IN (
                      'InProgress',
                      'Submitted',
                      'PendingReview'
                    )
                ) AS pending,

                (
                  SELECT COUNT(*)
                  FROM exam_attempts a
                  WHERE a.exam_id = ?
                    AND a.status = 'Graded'
                ) AS graded,

                (
                  SELECT COUNT(*)
                  FROM exam_attempts a
                  WHERE a.exam_id = ?
                    AND a.status = 'Graded'

                    AND NOT EXISTS (
                      SELECT 1
                      FROM exam_attempts newer
                      WHERE newer.exam_id = a.exam_id
                        AND newer.student_id = a.student_id
                        AND (
                          newer.attempt_number >
                            a.attempt_number
                          OR (
                            newer.attempt_number =
                              a.attempt_number
                            AND newer.id > a.id
                          )
                        )
                    )

                    AND NOT EXISTS (
                      SELECT 1
                      FROM exam_results er
                      WHERE er.exam_id = a.exam_id
                        AND er.student_id = a.student_id
                        AND er.status = 'Graded'
                        AND er.marks_obtained IS NOT NULL
                        AND er.source_attempt_id = a.id
                        AND ABS(
                          er.marks_obtained -
                          COALESCE(a.total_score, 0)
                        ) < 0.001
                    )
                ) AS missing_results
            `;

            db.query(
              checkSql,
              [examId, examId, examId],
              (checkErr, checkRows) => {
                if (checkErr) {
                  console.error(
                    'Grading verification:',
                    checkErr
                  );

                  return fail(
                    500,
                    'Could not verify grading and result synchronization.',
                    { error: checkErr.sqlMessage || checkErr.message }
                  );
                }

                const counts = checkRows[0];

                if (Number(counts.pending) > 0) {
                  return fail(
                    409,
                    'Some exam attempts are incomplete or awaiting grading.'
                  );
                }

                if (Number(counts.missing_results) > 0) {
                  return fail(
                    409,
                    'Latest graded attempts are not synchronized with exam_results.'
                  );
                }

                if (Number(counts.graded) === 0) {
                  return fail(
                    409,
                    'No graded results are available to publish.'
                  );
                }

                /* ========== CALCULATE GRADES ========== */

                const gradeSql = `
                  UPDATE exam_results er

                  JOIN exams e
                    ON e.id = er.exam_id

                  SET er.grade = CASE

                    WHEN er.marks_obtained /
                         e.total_marks * 100 >= 90
                      THEN 'A+'

                    WHEN er.marks_obtained /
                         e.total_marks * 100 >= 80
                      THEN 'A'

                    WHEN er.marks_obtained /
                         e.total_marks * 100 >= 70
                      THEN 'B'

                    WHEN er.marks_obtained /
                         e.total_marks * 100 >= 60
                      THEN 'C'

                    WHEN er.marks_obtained /
                         e.total_marks * 100 >= 50
                      THEN 'D'

                    ELSE 'F'

                  END

                  WHERE er.exam_id = ?
                    AND er.status = 'Graded'
                    AND er.marks_obtained IS NOT NULL
                    AND e.total_marks > 0
                `;

                db.query(
                  gradeSql,
                  [examId],
                  (gradeErr) => {
                    if (gradeErr) {
                      console.error(
                        'Grade calculation:',
                        gradeErr
                      );

                      return fail(
                        500,
                        'Could not calculate grades.',
                        { error: gradeErr.sqlMessage || gradeErr.message }
                      );
                    }

                    /* ========== PUBLISH RESULTS ========== */

                    const publishSql = `
                      UPDATE exams
                      SET result_published = 1
                      WHERE id = ?
                        AND result_published = 0
                    `;

                    db.query(
                      publishSql,
                      [examId],
                      (publishErr, result) => {
                        if (
                          publishErr ||
                          result.affectedRows !== 1
                        ) {
                          console.error(
                            'Publish results:',
                            publishErr
                          );

                          return fail(
                            500,
                            'Could not publish results.',
                            { error: publishErr?.sqlMessage || publishErr?.message }
                          );
                        }

                        return res.json({
                          message:
                            'Results published successfully.',
                          exam_id: examId,
                          published: true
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
  }
);


/* ========== STUDENT EXAM ATTEMPT STATUSES ========== */

app.get('/api/student/exam-attempt-statuses/:studentId', (req, res) => {
  const studentId = Number(req.params.studentId);

  if (!Number.isSafeInteger(studentId) || studentId <= 0) {
    return res.status(400).json({
      message: 'Invalid student ID.'
    });
  }

  const sql = `
    SELECT
      a.exam_id,
      a.id AS attempt_id,
      a.attempt_number,
      a.status,
      UNIX_TIMESTAMP(a.expires_at) AS expires_at_unix
    FROM exam_attempts a
    JOIN exams e
      ON e.id = a.exam_id
    JOIN course_enrollments ce
      ON ce.course_batch_id = e.course_batch_id
     AND ce.student_id = a.student_id
     AND ce.status = 'Active'
    WHERE a.student_id = ?
      AND e.exam_status = 'Published'
      AND a.id = (
        SELECT a2.id
        FROM exam_attempts a2
        WHERE a2.exam_id = a.exam_id
          AND a2.student_id = a.student_id
        ORDER BY a2.attempt_number DESC, a2.id DESC
        LIMIT 1
      )
    ORDER BY a.exam_id
  `;

  db.query(sql, [studentId], (err, rows) => {
    if (err) {
      console.error('Student attempt status error:', err);

      return res.status(500).json({
        message: 'Failed to load attempt statuses.'
      });
    }

    return res.json({
      attempts: rows
    });
  });
});


/* ========== INSTRUCTOR RESCHEDULE EXAM ========== */

app.put('/api/teacher/exams/:examId/reschedule', (req, res) => {
  const examId = Number(req.params.examId);
  const teacherId = Number(req.body?.teacher_id);
  const examDate = req.body?.exam_date;
  const startTime = req.body?.start_time;
  const duration = Number(req.body?.duration_minutes);

  const isDate =
    typeof examDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(examDate);

  const isTime =
    typeof startTime === 'string' &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(startTime);

  const dateIsReal =
    isDate &&
    !Number.isNaN(Date.parse(`${examDate}T12:00:00Z`)) &&
    new Date(`${examDate}T12:00:00Z`)
      .toISOString()
      .slice(0, 10) === examDate;

  if (
    !Number.isSafeInteger(examId) || examId <= 0 ||
    !Number.isSafeInteger(teacherId) || teacherId <= 0 ||
    !dateIsReal ||
    !isTime ||
    !Number.isSafeInteger(duration) ||
    duration < 1 ||
    duration > 480
  ) {
    return res.status(400).json({
      message:
        'Invalid schedule. Use a real date, HH:mm and duration 1–480.'
    });
  }

  // Verify exam and instructor authorization using proper table joins
  const verifySql = `
    SELECT
      e.id,
      e.exam_mode,
      e.exam_status,
      e.result_published,

      (
        SELECT COUNT(*)
        FROM exam_attempts
        WHERE exam_id = e.id
      ) AS attempt_count,

      (
        SELECT COUNT(*)
        FROM exam_results
        WHERE exam_id = e.id
      ) AS result_count,

      CASE
        WHEN TIMESTAMP(?, ?) > NOW()
        THEN 1
        ELSE 0
      END AS future_schedule

    FROM exams e
    JOIN course_batches cb ON cb.id = e.course_batch_id
    JOIN courses c ON c.id = cb.course_id
    WHERE e.id = ?
      AND (cb.instructor_id = ? OR c.proposed_by = ?)
  `;

  db.query(
    verifySql,
    [examDate, startTime, examId, teacherId, teacherId],
    (err, rows) => {
      if (err) {
        console.error('Reschedule verification error:', err);
        return res.status(500).json({
          message: 'Failed to verify exam schedule.',
          error: err.sqlMessage || err.message
        });
      }

      if (!rows.length) {
        return res.status(403).json({
          message: 'Exam not found or access denied.'
        });
      }

      const exam = rows[0];

      if (exam.exam_mode !== 'Online') {
        return res.status(409).json({
          message: 'Only Online exams can be rescheduled here.'
        });
      }

      if (Number(exam.result_published) === 1) {
        return res.status(409).json({
          message: 'Published results prevent rescheduling.'
        });
      }

      if (
        Number(exam.attempt_count) > 0 ||
        Number(exam.result_count) > 0
      ) {
        return res.status(409).json({
          message: 'Exam has student attempts or results. Use per-student extension/retake instead.'
        });
      }

      if (Number(exam.future_schedule) !== 1) {
        return res.status(400).json({
          message: 'New exam date and time must be in the future (server timezone).'
        });
      }

      const updateSql = `
        UPDATE exams
        SET exam_date = ?,
            start_time = ?,
            duration_minutes = ?
        WHERE id = ?
      `;

      db.query(
        updateSql,
        [
          examDate,
          `${startTime}:00`,
          duration,
          examId
        ],
        (updateErr, result) => {
          if (
            updateErr ||
            result.affectedRows !== 1
          ) {
            console.error('Reschedule update error:', updateErr);

            return res.status(500).json({
              message: 'Failed to reschedule exam.',
              error: updateErr?.sqlMessage || updateErr?.message
            });
          }

          return res.json({
            message: 'Exam rescheduled successfully.',
            exam_id: examId,
            exam_date: examDate,
            start_time: startTime,
            duration_minutes: duration
          });
        }
      );
    }
  );
});
};
