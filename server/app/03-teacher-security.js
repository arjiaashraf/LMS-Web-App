module.exports = (ctx) => {
const { app, authQuery, authenticateToken } = ctx;

/* ==========================================================
   CAMPUS 95 — CENTRAL API SECURITY GATE
   ==========================================================
   This middleware:
   1. Protects private API routes with JWT.
   2. Checks Admin, Instructor, and Student roles.
   3. Verifies selected user and exam ownership.
   4. Blocks the database debug endpoint.
   5. Supports staged rollout to avoid breaking the LMS.
   ========================================================== */

// Keep false until all frontend requests send JWT.
// Set LMS_ENFORCE_AUTH=true in .env after integration/testing.
const ENFORCE_LMS_AUTH =
  process.env.LMS_ENFORCE_AUTH === "true";


if (
  process.env.NODE_ENV === "production" &&
  !ENFORCE_LMS_AUTH
) {
  throw new Error(
    "SECURITY ERROR: Production requires LMS_ENFORCE_AUTH=true."
  );
}


const validSecurityId = (value) => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0;
};

const sameSecurityId = (a, b) =>
  validSecurityId(a) &&
  validSecurityId(b) &&
  Number(a) === Number(b);

const checkStudentAttemptOwnership = async (
  attemptId,
  studentId
) => {
  const rows = await authQuery(
    `SELECT id
     FROM exam_attempts
     WHERE id = ?
       AND student_id = ?
     LIMIT 1`,
    [attemptId, studentId]
  );

  return rows.length > 0;
};

const checkStudentExamEnrollment = async (
  examId,
  studentId
) => {
  const rows = await authQuery(
    `SELECT e.id
     FROM exams e
     JOIN course_enrollments ce
       ON ce.course_batch_id = e.course_batch_id
     WHERE e.id = ?
       AND ce.student_id = ?
       AND ce.status = 'Active'
     LIMIT 1`,
    [examId, studentId]
  );

  return rows.length > 0;
};

const checkTeacherExamOwnership = async (examId, teacherId) => {
  const rows = await authQuery(
    `SELECT e.id
     FROM exams e
     JOIN course_batches cb
       ON cb.id = e.course_batch_id
     LEFT JOIN courses c
       ON c.id = cb.course_id
     LEFT JOIN batch_instructors bi
       ON bi.batch_id = cb.id
     WHERE e.id = ?
       AND (
         e.teacher_id = ?
         OR cb.instructor_id = ?
         OR bi.instructor_id = ?
         OR c.proposed_by = ?
       )
     LIMIT 1`,
    [examId, teacherId, teacherId, teacherId, teacherId]
  );

  return rows.length > 0;
};

const checkTeacherAttemptOwnership = async (
  attemptId,
  teacherId
) => {
  const rows = await authQuery(
    `SELECT a.id
     FROM exam_attempts a
     JOIN exams e ON e.id = a.exam_id
     WHERE a.id = ?
       AND e.teacher_id = ?
     LIMIT 1`,
    [attemptId, teacherId]
  );

  return rows.length > 0;
};

const checkTeacherBatchAccess = async (
  batchId,
  teacherId
) => {
  const rows = await authQuery(
    `SELECT cb.id
     FROM course_batches cb
     WHERE cb.id = ?
       AND (
         cb.instructor_id = ?
         OR EXISTS (
           SELECT 1
           FROM batch_instructors bi
           WHERE bi.batch_id = cb.id
             AND bi.instructor_id = ?
         )
       )
     LIMIT 1`,
    [batchId, teacherId, teacherId]
  );

  return rows.length > 0;
};

const checkTeacherAssignmentAccess = async (
  assignmentId,
  teacherId
) => {
  const rows = await authQuery(
    `SELECT a.id
     FROM assignments a
     JOIN course_batches cb
       ON cb.id = a.course_batch_id
     WHERE a.id = ?
       AND (
         cb.instructor_id = ?
         OR EXISTS (
           SELECT 1
           FROM batch_instructors bi
           WHERE bi.batch_id = cb.id
             AND bi.instructor_id = ?
         )
       )
     LIMIT 1`,
    [assignmentId, teacherId, teacherId]
  );

  return rows.length > 0;
};



/* =====================================================
   CAMPUS 95 — INSTRUCTOR BACKEND SECURITY
   JWT + ROLE + OWNERSHIP
   Works independently of LMS_ENFORCE_AUTH.
   ===================================================== */

const instructorSecurity = async (req, res, next) => {
  try {
    if (!req.user || req.user.role !== "instructor") {
      return res.status(403).json({
        message: "Instructor access required."
      });
    }

    const teacherId = req.user.id;
    const method = req.method;
    
const route = `${req.baseUrl}${req.path}`.replace(/^\/api(?=\/)/, "");

    const deny = () =>
      res.status(403).json({
        message: "Access denied to this instructor resource."
      });

    const validId = (value) => {
      const id = Number(value);
      return Number.isSafeInteger(id) && id > 0;
    };

    const ownId = (value) =>
      validId(value) && Number(value) === teacherId;

    const body = req.body || {};

    // Never trust instructor IDs supplied by the frontend.
    for (const field of ["teacher_id", "instructor_id"]) {
      if (
        body[field] !== undefined &&
        !ownId(body[field])
      ) {
        return deny();
      }

      if (
        req.query[field] !== undefined &&
        !ownId(req.query[field])
      ) {
        return deny();
      }
    }

    const batchAccess = async (batchId) => {
      if (!validId(batchId)) return false;

      const rows = await authQuery(
        `SELECT cb.id
         FROM course_batches cb
         WHERE cb.id = ?
           AND (
             cb.instructor_id = ?
             OR EXISTS (
               SELECT 1
               FROM batch_instructors bi
               WHERE bi.batch_id = cb.id
                 AND bi.instructor_id = ?
             )
           )
         LIMIT 1`,
        [batchId, teacherId, teacherId]
      );

      return rows.length > 0;
    };

    const courseAccess = async (courseId) => {
      if (!validId(courseId)) return false;

      const rows = await authQuery(
        `SELECT cb.id
         FROM course_batches cb
         WHERE cb.course_id = ?
           AND (
             cb.instructor_id = ?
             OR EXISTS (
               SELECT 1
               FROM batch_instructors bi
               WHERE bi.batch_id = cb.id
                 AND bi.instructor_id = ?
             )
           )
         LIMIT 1`,
        [courseId, teacherId, teacherId]
      );

      return rows.length > 0;
    };

 const examAccess = async (examId) => {
      if (!validId(examId)) return false;

      const rows = await authQuery(
        `SELECT e.id
         FROM exams e
         JOIN course_batches cb
           ON cb.id = e.course_batch_id
         LEFT JOIN courses c
           ON c.id = cb.course_id
         LEFT JOIN batch_instructors bi
           ON bi.batch_id = cb.id
         WHERE e.id = ?
           AND (
             e.teacher_id = ?
             OR cb.instructor_id = ?
             OR bi.instructor_id = ?
             OR c.proposed_by = ?
           )
         LIMIT 1`,
        [examId, teacherId, teacherId, teacherId, teacherId]
      );

      return rows.length > 0;
    };

    const attemptAccess = async (attemptId) => {
      if (!validId(attemptId)) return false;

      const rows = await authQuery(
        `SELECT a.id
         FROM exam_attempts a
         JOIN exams e ON e.id = a.exam_id
         WHERE a.id = ?
           AND e.teacher_id = ?
         LIMIT 1`,
        [attemptId, teacherId]
      );

      return rows.length > 0;
    };

    const assignmentAccess = async (assignmentId) => {
      if (!validId(assignmentId)) return false;

      const rows = await authQuery(
        `SELECT a.id
         FROM assignments a
         JOIN course_batches cb
           ON cb.id = a.course_batch_id
         WHERE a.id = ?
           AND (
             cb.instructor_id = ?
             OR EXISTS (
               SELECT 1
               FROM batch_instructors bi
               WHERE bi.batch_id = cb.id
                 AND bi.instructor_id = ?
             )
           )
         LIMIT 1`,
        [assignmentId, teacherId, teacherId]
      );

      return rows.length > 0;
    };

    const sessionAccess = async (sessionId) => {
      if (!validId(sessionId)) return false;

      const rows = await authQuery(
        `SELECT cs.id
         FROM class_schedules cs
         WHERE cs.id = ?
           AND cs.instructor_id = ?
         LIMIT 1`,
        [sessionId, teacherId]
      );

      return rows.length > 0;
    };

    // =============================================
    // INSTRUCTOR COURSES
    // =============================================

    if (
      method === "POST" &&
      route === "/instructor/propose-course"
    ) {
      return next();
    }
    
    // Instructor can update only their own class.
    const classStatusMatch = route.match(
      /^\/teacher\/class-schedule\/status\/(\d+)$/
    );

    if (method === "PUT" && classStatusMatch) {
      return (await sessionAccess(classStatusMatch[1]))
        ? next()
        : deny();
    }


    const instructorBatches = route.match(
      /^\/instructor\/batches\/(\d+)$/
    );

    if (method === "GET" && instructorBatches) {
      return ownId(instructorBatches[1])
        ? next()
        : deny();
    }

    const batchStudents = route.match(
      /^\/(?:instructor|teacher)\/batch-students\/(\d+)$/
    );

    if (method === "GET" && batchStudents) {
      return (await batchAccess(batchStudents[1]))
        ? next()
        : deny();
    }

    

    // =============================================
    // ROUTES WITH INSTRUCTOR ID IN URL
    // =============================================

    const personalRoutes = [
      /^\/teacher\/dashboard\/(\d+)$/,
      /^\/teacher\/(\d+)$/,
      /^\/teacher\/update-profile\/(\d+)$/,
      /^\/teacher\/assignment-batches\/(\d+)$/,
      /^\/teacher\/assignments\/(\d+)$/,
      /^\/teacher\/class-schedules\/(\d+)$/,
      /^\/teacher\/courses\/(\d+)$/
    ];

    for (const pattern of personalRoutes) {
      const match = route.match(pattern);

      if (match) {
        return ownId(match[1]) ? next() : deny();
      }
    }

    const instructorExamsList = route.match(
      /^\/teacher\/exams\/(\d+)$/
    );

    if (method === "GET" && instructorExamsList) {
      return ownId(instructorExamsList[1])
        ? next()
        : deny();
    }

    // =============================================
    // ASSIGNMENT SECURITY
    // =============================================

    
    // Instructor may grade only assignments
    // belonging to their assigned batches.
    if (
      method === "POST" &&
      route === "/teacher/grade-submission"
    ) {
      const assignmentId = Number(body.assignment_id);

      if (
        !Number.isSafeInteger(assignmentId) ||
        assignmentId <= 0
      ) {
        return res.status(400).json({
          message: "Invalid assignment ID."
        });
      }

      return (await assignmentAccess(assignmentId))
        ? next()
        : deny();
    }


    if (
      method === "POST" &&
      route === "/teacher/assignments"
    ) {
      return (await batchAccess(body.course_batch_id))
        ? next()
        : deny();
    }

    const submissions = route.match(
      /^\/teacher\/assignment-submissions\/(\d+)\/(\d+)$/
    );

    if (method === "GET" && submissions) {
      if (!ownId(submissions[2])) return deny();

      return (await assignmentAccess(submissions[1]))
        ? next()
        : deny();
    }

    // =============================================
    // ONLINE CLASSES & ATTENDANCE
    // =============================================

    if (
      method === "POST" &&
      route === "/teacher/class-schedule"
    ) {
      return (await batchAccess(body.course_batch_id))
        ? next()
        : deny();
    }

    const updateClass = route.match(
      /^\/teacher\/class-schedule\/status\/(\d+)$/
    );

    if (method === "PUT" && updateClass) {
      return (await sessionAccess(updateClass[1]))
        ? next()
        : deny();
    }

    const attendanceSession = route.match(
      /^\/teacher\/attendance\/(\d+)$/
    );

    if (method === "GET" && attendanceSession) {
      return (await sessionAccess(attendanceSession[1]))
        ? next()
        : deny();
    }

    if (
      method === "POST" &&
      route === "/teacher/attendance"
    ) {
      return (await sessionAccess(body.class_session_id))
        ? next()
        : deny();
    }

    // =============================================
    // EXAM CREATION & QUESTION MANAGEMENT
    // =============================================

    if (
      method === "POST" &&
      route === "/teacher/exams"
    ) {
      return (await courseAccess(body.course_id))
        ? next()
        : deny();
    }

    if (
      method === "POST" &&
      route === "/teacher/exam-questions"
    ) {
      return (await examAccess(body.exam_id))
        ? next()
        : deny();
    }

    const examQuestions = route.match(
      /^\/teacher\/exam-questions\/(\d+)\/(\d+)$/
    );

    if (method === "GET" && examQuestions) {
      if (!ownId(examQuestions[2])) return deny();

      return (await examAccess(examQuestions[1]))
        ? next()
        : deny();
    }

    // =============================================
    // EXAM RESULTS, PUBLISHING & EXTENSIONS
    // =============================================

    const examResultStudents = route.match(
      /^\/teacher\/exam-results\/(\d+)\/(\d+)$/
    );

    if (method === "GET" && examResultStudents) {
      if (!ownId(examResultStudents[2])) return deny();

      return (await examAccess(examResultStudents[1]))
        ? next()
        : deny();
    }

    const examOperation = route.match(
      /^\/teacher\/exams\/(\d+)\/(settings|publish|publish-results|reschedule)$/
    );

    if (examOperation && method === "PUT") {
      return (await examAccess(examOperation[1]))
        ? next()
        : deny();
    }

   const deleteExamRoute = route.match(
      /^\/teacher\/exams\/(\d+)$/
    );

    if (deleteExamRoute && method === "DELETE") {
      return (await examAccess(deleteExamRoute[1]))
        ? next()
        : deny();
    }

    const submittedAttempts = route.match(
      /^\/teacher\/exams\/(\d+)\/submitted-attempts\/(\d+)$/
    );

    if (method === "GET" && submittedAttempts) {
      if (!ownId(submittedAttempts[2])) return deny();

      return (await examAccess(submittedAttempts[1]))
        ? next()
        : deny();
    }

    const reviewAttempt = route.match(
      /^\/teacher\/exam-attempts\/(\d+)\/review\/(\d+)$/
    );

    if (method === "GET" && reviewAttempt) {
      if (!ownId(reviewAttempt[2])) return deny();

      return (await attemptAccess(reviewAttempt[1]))
        ? next()
        : deny();
    }

    const gradeAttempt = route.match(
      /^\/teacher\/exam-attempts\/(\d+)\/grade-answer$/
    );

    if (method === "PUT" && gradeAttempt) {
      return (await attemptAccess(gradeAttempt[1]))
        ? next()
        : deny();
    }

    if (
      method === "POST" &&
      route === "/teacher/exam-results"
    ) {
      return (await examAccess(body.exam_id))
        ? next()
        : deny();
    }

    const feedbackRoute = route.match(
      /^\/teacher\/exam-results\/(\d+)\/(\d+)\/feedback$/
    );

    if (method === "PUT" && feedbackRoute) {
      return (await examAccess(feedbackRoute[1]))
        ? next()
        : deny();
    }

    const extensionRoute = route.match(
      /^\/teacher\/exams\/(\d+)\/extensions\/(\d+)$/
    );

    if (extensionRoute) {
      const examId = extensionRoute[1];
      const secondId = extensionRoute[2];

      if (method === "GET" && !ownId(secondId)) {
        return deny();
      }

      if (method !== "GET" && method !== "PUT") {
        return deny();
      }

      // PUT secondId is studentId, not teacherId.
      return (await examAccess(examId))
        ? next()
        : deny();
    }

    // =============================================
    // ASSIGNMENT MARKS VIEW
    // =============================================

    const assignmentMarks = route.match(
      /^\/teacher\/batches\/(\d+)\/assignment-marks\/(\d+)$/
    );

    if (method === "GET" && assignmentMarks) {
      if (!ownId(assignmentMarks[2])) return deny();

      return (await batchAccess(assignmentMarks[1]))
        ? next()
        : deny();
    }

    // =============================================
    // INSTRUCTOR COMPLAINTS
    // =============================================

    if (
      method === "POST" &&
      route === "/teacher/complaints"
    ) {
      return ownId(body.user_id) ? next() : deny();
    }

    const teacherComplaints = route.match(
      /^\/teacher\/complaints\/(\d+)$/
    );

    if (method === "GET" && teacherComplaints) {
      return ownId(teacherComplaints[1]) ? next() : deny();
    }

    if (
      method === "GET" &&
      (
        route === "/teacher/salary-slips" ||
        /^\/teacher\/salary-slips\/\d+\/pdf$/.test(route)
      )
    ) {
      return next();
    }

    // Unrecognized instructor API: DENY BY DEFAULT.
    return res.status(403).json({
      message: "Instructor route needs authorization policy."
    });

    // Unrecognized instructor API: DENY BY DEFAULT.
    return res.status(403).json({
      message: "Instructor route needs authorization policy."
    });
    // Unrecognized instructor API: DENY BY DEFAULT.
    return res.status(403).json({
      message: "Instructor route needs authorization policy."
    });

  } catch (error) {
    console.error("Instructor authorization error:", error);

    return res.status(500).json({
      message: "Instructor authorization failed."
    });
  }
};

// Apply before instructor API handlers.
app.use(
  ["/api/teacher", "/api/instructor"],
  authenticateToken,
  instructorSecurity
);

Object.assign(ctx, { ENFORCE_LMS_AUTH, checkStudentAttemptOwnership, checkStudentExamEnrollment, checkTeacherAssignmentAccess, checkTeacherAttemptOwnership, checkTeacherBatchAccess, checkTeacherExamOwnership, sameSecurityId });
};
