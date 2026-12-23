module.exports = (ctx) => {
const { ENFORCE_LMS_AUTH, app, authenticateToken, authorizeRoles, checkStudentAttemptOwnership, checkStudentExamEnrollment, checkTeacherAssignmentAccess, checkTeacherAttemptOwnership, checkTeacherBatchAccess, checkTeacherExamOwnership, db, fs, path, receiptDirectory, sameSecurityId } = ctx;

const campus95SecurityGate = async (req, res, next) => {
  const apiPath = req.path;
  const method = req.method.toUpperCase();

  if (!apiPath.startsWith("/api/")) {
    return next();
  }

  // Never expose database debugging information.
  if (apiPath === "/api/debug/database") {
    return res.status(404).json({
      message: "Not found."
    });
  }

  // Rollout safety switch.
  if (!ENFORCE_LMS_AUTH) {
    return next();
  }

  // Only these API routes are public.
  // Only these API routes are public.
  const publicRoutes = new Set([
    "POST /login",
    "POST /api/login",
    "POST /register",
    "POST /api/register",
    "POST /auth/verify-email",
    "POST /api/auth/verify-email",
    "POST /auth/resend-otp",
    "POST /api/auth/resend-otp",
    "POST /forgot-password",
    "POST /api/forgot-password",
    "POST /reset-password",
    "POST /api/reset-password",
    "GET /payment-settings",
    "GET /api/payment-settings",
    "GET /student/courses",
    "GET /api/student/courses",
    "GET /whatsapp/webhook",
    "GET /api/whatsapp/webhook",
    "POST /whatsapp/webhook",
    "POST /api/whatsapp/webhook",
  ]);

  if (
    publicRoutes.has(`${method} ${apiPath}`) ||
    apiPath.startsWith("/api/public/")
  ) {
    return next();
  }

  // Token verification; the middleware reads the DB user.
  authenticateToken(req, res, async () => {
    try {
      const user = req.user;

      if (!user) {
        return res.status(401).json({
          message: "Authentication required."
        });
      }

      const role = user.role;
      const userId = user.id;

      const deny = () =>
        res.status(403).json({
          message: "Access denied."
        });

      // Instructor may view students only in assigned batches.
      const attendanceRosterMatch = apiPath.match(
        /^\/api\/admin\/class-batch-students\/(\d+)$/
      );

      if (
        method === "GET" &&
        attendanceRosterMatch &&
        role === "instructor"
      ) {
        const allowed = await checkTeacherBatchAccess(
          attendanceRosterMatch[1],
          userId
        );

        if (!allowed) return deny();

        return next();
      }

      // ========== ADMIN ROUTES ==========

      if (apiPath.startsWith("/api/admin/")) {
        return role === "admin" ? next() : deny();
      }

      // Admin-managed student and teacher lists.
      if (
        apiPath === "/api/students" ||
        apiPath === "/api/teachers"
      ) {
        return role === "admin" ? next() : deny();
      }

      if (apiPath === "/api/me/contact" || apiPath.startsWith("/api/x/")) {
        return next();
      }

      if (apiPath.startsWith("/api/whatsapp/")) {
        return role === "admin" ? next() : deny();
      }

      // ========== STUDENT ROUTES ==========

      if (apiPath.startsWith("/api/student/")) {
        if (role !== "student" && role !== "admin") {
          return deny();
        }

        // Admin can access student records.
        if (role === "admin") return next();

        // Student IDs supplied as URL parameters.
        const studentIdPaths = [
          /^\/api\/student\/(\d+)$/,
          /^\/api\/student\/dashboard\/(\d+)$/,
          /^\/api\/student\/update-profile\/(\d+)$/,
          /^\/api\/student\/enrolled-batches\/(\d+)$/,
          /^\/api\/student\/assignments\/(\d+)$/,
          /^\/api\/student\/class-schedules\/(\d+)$/,
          /^\/api\/student\/attendance\/(\d+)$/,
          /^\/api\/student\/exams\/(\d+)$/,
          /^\/api\/student\/exam-attempt-statuses\/(\d+)$/,
          /^\/api\/student\/complaints\/(\d+)$/,
        ];

        for (const pattern of studentIdPaths) {
          const match = apiPath.match(pattern);

          if (
            match &&
            !sameSecurityId(match[1], userId)
          ) {
            return deny();
          }
        }

        // Student ID inside JSON or multipart form data.
        const bodyStudentId =
          req.body?.student_id ?? req.body?.studentId ?? req.body?.user_id;

        if (
          bodyStudentId !== undefined &&
          !sameSecurityId(bodyStudentId, userId)
        ) {
          return deny();
        }

        // Attempt ownership.
        const attemptMatch = apiPath.match(
          /^\/api\/student\/exam-attempts\/(\d+)(?:\/.*)?$/
        );

        if (attemptMatch) {
          const ownsAttempt =
            await checkStudentAttemptOwnership(
              attemptMatch[1],
              userId
            );

          if (!ownsAttempt) return deny();
        }

        // Exam enrollment.
        const startMatch = apiPath.match(
          /^\/api\/student\/exams\/(\d+)\/start$/
        );

        if (startMatch) {
          const enrolled =
            await checkStudentExamEnrollment(
              startMatch[1],
              userId
            );

          if (!enrolled) return deny();
        }

        return next();
      }

      // ========== INSTRUCTOR ROUTES ==========

      if (
        apiPath.startsWith("/api/teacher/") ||
        apiPath.startsWith("/api/instructor/")
      ) {
        if (role !== "instructor" && role !== "admin") {
          return deny();
        }

        if (role === "admin") return next();

        // Delete exam ownership check (parameter is examId, not teacherId).
        const deleteExamMatch =
          method === "DELETE"
            ? apiPath.match(/^\/api\/teacher\/exams\/(\d+)$/)
            : null;

        if (deleteExamMatch) {
          const ownsExam =
            await checkTeacherExamOwnership(
              deleteExamMatch[1],
              userId
            );

          if (!ownsExam) return deny();
          return next();
        }

        // Match URL parameters that identify the instructor.
        const teacherIdPatterns = [
          /^\/api\/teacher\/dashboard\/(\d+)$/,
          /^\/api\/teacher\/(\d+)$/,
          /^\/api\/teacher\/update-profile\/(\d+)$/,
          /^\/api\/teacher\/assignment-batches\/(\d+)$/,
          /^\/api\/teacher\/assignments\/(\d+)$/,
          /^\/api\/teacher\/class-schedules\/(\d+)$/,
          /^\/api\/teacher\/courses\/(\d+)$/,
          /^\/api\/teacher\/exams\/(\d+)$/,
          /^\/api\/instructor\/batches\/(\d+)$/,
          /^\/api\/teacher\/exam-results\/\d+\/(\d+)$/,
          /^\/api\/teacher\/exam-questions\/\d+\/(\d+)$/,
          /^\/api\/teacher\/assignment-submissions\/\d+\/(\d+)$/,
          /^\/api\/teacher\/exam-attempts\/\d+\/review\/(\d+)$/,
          /^\/api\/teacher\/exams\/\d+\/submitted-attempts\/(\d+)$/,
          /^\/api\/teacher\/batches\/\d+\/assignment-marks\/(\d+)$/,
        ];

        for (const pattern of teacherIdPatterns) {
          const match = apiPath.match(pattern);

          if (
            match &&
            !sameSecurityId(match[1], userId)
          ) {
            return deny();
          }
        }

        const bodyTeacherId =
          req.body?.teacher_id ??
          req.body?.instructor_id;

        if (
          bodyTeacherId !== undefined &&
          !sameSecurityId(bodyTeacherId, userId)
        ) {
          return deny();
        }

        // Direct exam ownership.
        const examMatch = apiPath.match(
          /^\/api\/teacher\/exams\/(\d+)\/(?:settings|publish|publish-results|reschedule|extensions\/.*)$/
        );

        if (examMatch) {
          const ownsExam =
            await checkTeacherExamOwnership(
              examMatch[1],
              userId
            );

          if (!ownsExam) return deny();
        }

        // Grading/review attempt ownership.
        const attemptMatch = apiPath.match(
          /^\/api\/teacher\/exam-attempts\/(\d+)(?:\/.*)?$/
        );

        if (attemptMatch) {
          const ownsAttempt =
            await checkTeacherAttemptOwnership(
              attemptMatch[1],
              userId
            );

          if (!ownsAttempt) return deny();
        }

        // Batch access.
        const batchMatch = apiPath.match(
          /^\/api\/(?:teacher\/batches|teacher\/batch-students|instructor\/batch-students)\/(\d+)(?:\/.*)?$/
        );

        if (batchMatch) {
          const assigned =
            await checkTeacherBatchAccess(
              batchMatch[1],
              userId
            );

          if (!assigned) return deny();
        }

        // Assignment submission access.
        const assignmentMatch = apiPath.match(
          /^\/api\/teacher\/assignment-submissions\/(\d+)\/\d+$/
        );

        if (assignmentMatch) {
          const assigned =
            await checkTeacherAssignmentAccess(
              assignmentMatch[1],
              userId
            );

          if (!assigned) return deny();
        }

        return next();
      }

      // Public catalog endpoints that require login.
      if (apiPath.startsWith("/api/course-batches/")) {
        return next();
      }

      // Fail closed for any other API not explicitly mapped.
      return res.status(403).json({
        message: "This API route needs a security policy."
      });
    } catch (error) {
      console.error("Security gate error:", error);

      return res.status(500).json({
        message: "Authorization check failed."
      });
    }
  });
};


/* ================================================
   CAMPUS 95 — REMAINING API LOCKDOWN
   ================================================ */

const campus95FinalApiGuard = (req, res, next) => {
  const route = req.path;
  const method = req.method.toUpperCase();

  // Ye routes apni auth khud karte hain (features.js / jobs.js)
  if (route.startsWith("/public/") || route.startsWith("/x/") || route === "/me/contact") {
    return next();
  }

  if (route === "/whatsapp/webhook" || route.startsWith("/whatsapp/")) {
    return next();
  }

  // Disable diagnostic endpoints.
  if (
    route === "/debug/database" ||
    route === "/test-route"
  ) {
    return res.status(404).json({
      message: "Not found."
    });
  }
  // Explicit public routes.
 const publicRoutes = new Set([
  "POST /login",
  "POST /register",
  "POST /auth/verify-email",
  "POST /auth/resend-otp",
  "POST /forgot-password",
  "POST /reset-password",
  "GET /payment-settings",
  "GET /student/courses"
  
]);

  if (publicRoutes.has(`${method} ${route}`)) {
    return next();
  }

  // Admin / Student / Instructor routes are protected
  // by their independently registered security guards.
  
  // Admin-only student and teacher listings.
  // These URLs do not start with /admin,
  // so the final guard must handle them explicitly.
  if (
    method === "GET" &&
    (route === "/students" || route === "/teachers")
  ) {
    return authenticateToken(req, res, () => {
      return authorizeRoles("admin")(req, res, next);
    });
  }

  if (
    route.startsWith("/admin/") ||
    route.startsWith("/student/") ||
    route.startsWith("/teacher/") ||
    route.startsWith("/instructor/")
  ) {
    return next();
  }

  // Shared course batches require authenticated access.
  if (
    method === "GET" &&
    /^\/course-batches\/\d+$/.test(route)
  ) {
    if (req.user) return next();

    return authenticateToken(req, res, next);
  }

  // Unknown API endpoints are denied.
  return res.status(403).json({
    message: "API route is not authorized."
  });
};

app.use("/api", campus95FinalApiGuard);

app.use(campus95SecurityGate);

/* =================================================
   ADMIN — VIEW PAYMENT RECEIPT (PROTECTED)
   ================================================= */

app.get(
  "/api/admin/payment-receipt/:enrollmentId",
  authenticateToken,
  authorizeRoles("admin"),
  (req, res) => {
    const enrollmentId = Number(req.params.enrollmentId);

    if (!Number.isSafeInteger(enrollmentId) || enrollmentId <= 0) {
      return res.status(400).json({
        message: "Invalid enrollment ID."
      });
    }

    db.query(
      `SELECT payment_proof
       FROM course_enrollments
       WHERE id = ?`,
      [enrollmentId],
      (err, results) => {
        if (err) {
          return res.status(500).json({
            message: "Database error."
          });
        }

        if (!results.length || !results[0].payment_proof) {
          return res.status(404).json({
            message: "Receipt not found."
          });
        }

        const proof = String(results[0].payment_proof).trim();

        // 1. Database stored Data URL (Base64)
        const dataUrlMatch = /^data:(image\/jpeg|image\/png|application\/pdf);base64,(.+)$/s.exec(proof);
        if (dataUrlMatch) {
          const mimeType = dataUrlMatch[1];
          const fileBuffer = Buffer.from(dataUrlMatch[2], "base64");
          res.setHeader("Content-Type", mimeType);
          res.setHeader("Content-Length", fileBuffer.length);
          return res.send(fileBuffer);
        }

        // 2. Fallback for legacy local disk files
        if (/^[a-f0-9-]{36}\.(jpg|png|pdf)$/.test(proof)) {
          const fullPath = path.join(receiptDirectory, proof);
          if (!fs.existsSync(fullPath)) {
            return res.status(404).json({
              message: "Receipt file no longer exists on server storage."
            });
          }
          return res.sendFile(proof, { root: receiptDirectory });
        }

        return res.status(404).json({
          message: "Valid receipt not found."
        });
      }
    );
  }
);
};
