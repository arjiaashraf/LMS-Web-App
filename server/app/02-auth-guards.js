module.exports = (ctx) => {
const { app, authQuery, jwt, path } = ctx;

/* =================================================
   CAMPUS 95 — JWT AUTHENTICATION MIDDLEWARE
   ================================================= */

const authenticateToken = async (req, res, next) => {
  if (req.user && req.user.id) {
    return next();
  }

  const authorization = req.headers.authorization || "";

  const match = /^Bearer\s+(.+)$/i.exec(authorization);

  if (!match) {
    return res.status(401).json({
      message: "Authentication required. Please login."
    });
  }

  const token = match[1];

  try {
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing.");

      return res.status(500).json({
        message: "Authentication configuration error."
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET,
      { algorithms: ["HS256"] }
    );

    const userId = Number(decoded.sub);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(401).json({
        message: "Invalid authentication token."
      });
    }

    
const users = await authQuery(
  `SELECT id, name, email, role, status, email_verified
   FROM users
   WHERE id = ?
     AND is_deleted = 0
   LIMIT 1`,
  [userId]
);


    if (!users.length) {
      return res.status(401).json({
        message: "User account no longer exists."
      });
    }

    const user = users[0];

   if (user.role !== "admin" && Number(user.email_verified) !== 1) {
      return res.status(403).json({
        message: "Email verification required."
      });
    }

    if (
      user.role !== "admin" &&
      user.status !== "approved"
    ) {
      return res.status(403).json({
        message: "Your account is not approved."
      });
    }

    req.user = {
      id: Number(user.id),
      name: user.name,
      email: user.email,
      role: user.role
    };

    next();

  } catch (error) {
    if (
      error.name === "TokenExpiredError" ||
      error.name === "JsonWebTokenError" ||
      error.name === "NotBeforeError"
    ) {
      return res.status(401).json({
        message: "Session expired or invalid. Please login again."
      });
    }

    console.error("Authentication error:", error);

    return res.status(500).json({
      message: "Failed to verify authentication."
    });
  }
};


/* =================================================
   ROLE-BASED AUTHORIZATION MIDDLEWARE
   ================================================= */



const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {

    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required."
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Access denied. Insufficient permissions."
      });
    }

    next();
  };
};


/* =====================================================
   CAMPUS 95 — ADMIN & STUDENT SECURITY
   Protected independently of LMS_ENFORCE_AUTH flag.
   ===================================================== */

const securePositiveId = (value) => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0;
};

const secureSameUser = (value, userId) =>
  securePositiveId(value) &&
  Number(value) === Number(userId);

const securityDenied = (res) =>
  res.status(403).json({
    message: "Access denied. Insufficient permissions."
  });

// =============== ADMIN SECURITY ===============

// Protect all /api/admin/* routes.
// Exception: instructors viewing their assigned batch roster.
app.use("/api/admin", authenticateToken, async (req, res, next) => {
  if (req.user.role === "admin") {
    return next();
  }

  const rosterMatch =
    req.method === "GET"
      ? req.path.match(/^\/class-batch-students\/(\d+)$/)
      : null;

  if (req.user.role === "instructor" && rosterMatch) {
    try {
      const batchId = Number(rosterMatch[1]);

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
        [batchId, req.user.id, req.user.id]
      );

      if (!rows.length) {
        return securityDenied(res);
      }

      return next();
    } catch (error) {
      console.error("Roster authorization error:", error);
      return res.status(500).json({
        message: "Authorization check failed."
      });
    }
  }

  return securityDenied(res);
});

// Admin-managed user listings.
app.use(
  ["/api/students", "/api/teachers"],
  authenticateToken,
  authorizeRoles("admin")
);

// =============== STUDENT SECURITY ===============

app.use("/api/student", (req, res, next) => {
  // Published course catalog is public.
  if (req.method === "GET" && req.path === "/courses") {
    return next();
  }

  return authenticateToken(req, res, () => {
    authorizeRoles("student")(req, res, next);
  });
});

// Verify student identity and ownership.
app.use("/api/student", async (req, res, next) => {
  if (req.method === "GET" && req.path === "/courses") {
    return next();
  }

  const userId = req.user.id;

  let path;
  try {
    path = decodeURIComponent(req.path);
  } catch {
    return securityDenied(res);
  }

  // Fee lock: locked student sirf dashboard, payments aur profile dekh sakta hai.
  const allowedWhenLocked =
    /^\/(dashboard\/\d+|invoices\/\d+|invoices\/\d+\/pay|update-profile\/\d+|enrolled-batches\/\d+|complaints(\/\d+)?|enroll-batch|\d+)$/;

  if (!allowedWhenLocked.test(path)) {
    try {
      const rows = await authQuery(
        "SELECT lms_locked FROM users WHERE id = ? LIMIT 1",
        [userId]
      );
      if (Number(rows[0]?.lms_locked) === 1) {
        return res.status(403).json({
          message: "Fee overdue hone ki wajah se access locked hai. My Payments mein receipt upload karein.",
          lms_locked: true
        });
      }
    } catch (error) {
      console.error("Fee lock check error:", error);
      return res.status(500).json({ message: "Authorization check failed." });
    }
  }

  // These paths contain student IDs, not resource IDs.
  const studentIdPatterns = [
    /^\/(\d+)$/,
    /^\/dashboard\/(\d+)$/,
    /^\/update-profile\/(\d+)$/,
    /^\/enrolled-batches\/(\d+)$/,
    /^\/assignments\/(\d+)$/,
    /^\/attendance\/(\d+)$/,
    /^\/class-schedules\/(\d+)$/,
    /^\/exams\/(\d+)$/,
    /^\/exam-attempt-statuses\/(\d+)$/,
    /^\/complaints\/(\d+)$/,
    /^\/invoices\/(\d+)$/,
  ];

  for (const pattern of studentIdPatterns) {
    const match = path.match(pattern);

    if (match && !secureSameUser(match[1], userId)) {
      return securityDenied(res);
    }
  }

  // Check student IDs supplied inside JSON.
  // Multipart data is parsed later by Multer.
  for (const field of ["student_id", "studentId", "user_id"]) {
    if (
      req.body?.[field] !== undefined &&
      !secureSameUser(req.body[field], userId)
    ) {
      return securityDenied(res);
    }

    if (
      req.query?.[field] !== undefined &&
      !secureSameUser(req.query[field], userId)
    ) {
      return securityDenied(res);
    }
  }

  try {
    // A student may access only their own exam attempts.
    const attemptMatch = path.match(
      /^\/exam-attempts\/(\d+)(?:\/.*)?$/
    );

    if (attemptMatch) {
      const attemptId = Number(attemptMatch[1]);

      const attempts = await authQuery(
        `SELECT id
         FROM exam_attempts
         WHERE id = ?
           AND student_id = ?
         LIMIT 1`,
        [attemptId, userId]
      );

      if (!attempts.length) {
        return securityDenied(res);
      }
    }

    // A student may start only an enrolled exam.
    const examStartMatch = path.match(
      /^\/exams\/(\d+)\/start$/
    );

    if (examStartMatch) {
      const examId = Number(examStartMatch[1]);

      const exams = await authQuery(
        `SELECT e.id
         FROM exams e
         JOIN course_enrollments ce
           ON ce.course_batch_id = e.course_batch_id
         WHERE e.id = ?
           AND ce.student_id = ?
           AND ce.status = 'Active'
         LIMIT 1`,
        [examId, userId]
      );

      if (!exams.length) {
        return securityDenied(res);
      }
    }

    return next();
  } catch (error) {
    console.error("Student authorization error:", error);

    return res.status(500).json({
      message: "Authorization check failed."
    });
  }
});

Object.assign(ctx, { authenticateToken, authorizeRoles });
};
