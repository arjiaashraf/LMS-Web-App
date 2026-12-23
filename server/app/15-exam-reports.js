module.exports = (ctx) => {
const { app, db } = ctx;

/* =========================================================
   ADMIN EXAM REPORTS — READ ONLY
   Overview + student results + individual attempt timeline
   ========================================================= */

const adminExamReportQuery = (sql, values = []) =>
  new Promise((resolve, reject) => {
    db.query(
      { sql, values, timeout: 10000 },
      (error, rows) => {
        if (error) reject(error);
        else resolve(rows);
      }
    );
  });

// Get actual creation timestamp only if exams.created_at exists.
// Never substitute exam_date as the creation date.
const getExamCreationColumn = async () => {
  const columns = await adminExamReportQuery(
    "SHOW COLUMNS FROM exams LIKE 'created_at'"
  );

  return columns.length > 0
    ? "DATE_FORMAT(e.created_at, '%Y-%m-%d %H:%i:%s')"
    : "NULL";
};


// =============== ALL EXAM REPORTS ===============

app.get('/api/admin/exam-reports', async (req, res) => {
  try {
    const createdExpression =
      await getExamCreationColumn();

    const exams = await adminExamReportQuery(`
      SELECT
        e.id,
        e.title,
        e.exam_type,
        e.exam_mode,
        e.exam_status,
        e.result_published,
        e.total_marks,
        e.course_batch_id,

        DATE_FORMAT(e.exam_date, '%Y-%m-%d')
          AS exam_date,

        TIME_FORMAT(e.start_time, '%H:%i:%s')
          AS start_time,

        e.duration_minutes,
        e.attempt_limit,

        ${createdExpression} AS created_at,

        c.title AS course_title,

        u.id AS teacher_id,
        u.name AS teacher_name,

        (
          SELECT COUNT(DISTINCT ce.student_id)
          FROM course_enrollments ce
          WHERE ce.course_batch_id = e.course_batch_id
            AND ce.status = 'Active'
        ) AS total_students,

        (
          SELECT COUNT(DISTINCT ea.student_id)
          FROM exam_attempts ea
          WHERE ea.exam_id = e.id
        ) AS students_attempted,

        (
          SELECT COUNT(*)
          FROM exam_attempts ea
          WHERE ea.exam_id = e.id
        ) AS total_attempts,

        (
          SELECT COUNT(DISTINCT er.student_id)
          FROM exam_results er
          WHERE er.exam_id = e.id
            AND er.status = 'Graded'
        ) AS graded_students

      FROM exams e

      JOIN courses c
        ON c.id = e.course_id

      JOIN users u
        ON u.id = e.teacher_id

      ORDER BY e.exam_date DESC, e.id DESC
    `);

    return res.json({
      totalExams: exams.length,

      publishedExams: exams.filter(
        e => e.exam_status === 'Published'
      ).length,

      resultsPublished: exams.filter(
        e => Number(e.result_published) === 1
      ).length,

      exams: exams.map(e => ({
        ...e,
        total_students: Number(e.total_students || 0),
        students_attempted: Number(e.students_attempted || 0),
        total_attempts: Number(e.total_attempts || 0),
        graded_students: Number(e.graded_students || 0),
        result_published: Number(e.result_published || 0)
      }))
    });

  } catch (error) {
    console.error('Admin exam reports error:', error);

    return res.status(500).json({
      message: 'Failed to load exam reports.'
    });
  }
});


// =============== SINGLE EXAM FULL REPORT ===============

app.get(
  '/api/admin/exam-reports/:examId',
  async (req, res) => {
    const examId = Number(req.params.examId);

    if (!Number.isSafeInteger(examId) || examId <= 0) {
      return res.status(400).json({
        message: 'Invalid exam ID.'
      });
    }

    try {
      const createdExpression =
        await getExamCreationColumn();

      const exams = await adminExamReportQuery(`
        SELECT
          e.id,
          e.title,
          e.exam_type,
          e.exam_mode,
          e.exam_status,
          e.result_published,
          e.total_marks,
          e.course_batch_id,

          DATE_FORMAT(e.exam_date, '%Y-%m-%d')
            AS exam_date,

          TIME_FORMAT(e.start_time, '%H:%i:%s')
            AS start_time,

          e.duration_minutes,
          e.attempt_limit,

          ${createdExpression} AS created_at,

          c.title AS course_title,
          u.name AS teacher_name

        FROM exams e

        JOIN courses c
          ON c.id = e.course_id

        JOIN users u
          ON u.id = e.teacher_id

        WHERE e.id = ?
        LIMIT 1
      `, [examId]);

      if (!exams.length) {
        return res.status(404).json({
          message: 'Exam not found.'
        });
      }

      const exam = exams[0];

      // Enrolled students and stored exam results
      const rawStudents = await adminExamReportQuery(`
        SELECT
          u.id AS student_id,
          u.name AS student_name,
          u.email AS student_email,

          er.id AS result_id,
          er.marks_obtained,
          er.grade,
          er.feedback,

          COALESCE(er.status, 'Pending')
            AS result_status

        FROM users u

        JOIN course_enrollments ce
          ON ce.student_id = u.id
         AND ce.status = 'Active'

        LEFT JOIN exam_results er
          ON er.exam_id = ?
         AND er.student_id = u.id

        WHERE ce.course_batch_id = ?
          AND u.role = 'student'

        ORDER BY u.name ASC, u.id ASC, er.id DESC
      `, [examId, exam.course_batch_id]);

      const students = [];
      const seenStudents = new Set();

      for (const row of rawStudents || []) {
        const key = Number(row.student_id);
        if (!seenStudents.has(key)) {
          seenStudents.add(key);
          students.push(row);
        }
      }

      // Every recorded attempt, including retakes
      const attempts = await adminExamReportQuery(`
        SELECT
          ea.id AS attempt_id,
          ea.student_id,
          u.name AS student_name,

          ea.attempt_number, 
          ea.status,
          ea.total_score,

          DATE_FORMAT(
            ea.started_at, '%Y-%m-%d %H:%i:%s'
          ) AS started_at,

          DATE_FORMAT(
            ea.submitted_at, '%Y-%m-%d %H:%i:%s'
          ) AS submitted_at,

          DATE_FORMAT(
            ea.expires_at, '%Y-%m-%d %H:%i:%s'
          ) AS expires_at

        FROM exam_attempts ea

        JOIN users u
          ON u.id = ea.student_id

        WHERE ea.exam_id = ?

        ORDER BY
          ea.student_id ASC,
          ea.attempt_number ASC,
          ea.id ASC
      `, [examId]);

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

      const formattedStudents = students.map(student => ({
        ...student,

        marks_obtained:
          student.marks_obtained == null
            ? null
            : Number(student.marks_obtained),

        attempts: attemptMap.get(
          Number(student.student_id)
        ) || []
      }));

      return res.json({
        exam: {
          ...exam,
          result_published: Number(
            exam.result_published || 0
          )
        },

        students: formattedStudents,

        totalAttempts: attempts.length,

        studentsAttempted: attemptMap.size
      });

    } catch (error) {
      console.error(
        'Admin full exam report error:',
        error
      );

      return res.status(500).json({
        message: 'Failed to load full exam report.',
        error: error.sqlMessage || error.message
      });
    }
  }
);
};
