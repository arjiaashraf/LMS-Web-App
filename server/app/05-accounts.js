module.exports = (ctx) => {
const { EMAIL_OTP_MINUTES, MAX_OTP_ATTEMPTS, app, authQuery, authenticateToken, authorizeRoles, bcrypt, createLoginToken, crypto, db, mailTransport, makeOtp, normalizeEmail } = ctx;
const formatSalaryMonthLabel = (...args) => ctx.formatSalaryMonthLabel(...args);
const sendSalarySlipEmail = (...args) => ctx.sendSalarySlipEmail(...args);
const buildSalarySlipPdfBuffer = (...args) => ctx.buildSalarySlipPdfBuffer(...args);

const sendVerificationCode = async (user) => {
  const otp = makeOtp();
  const hash = await bcrypt.hash(otp, 10);

  await authQuery(
    `INSERT INTO email_verification_codes
       (user_id, code_hash, expires_at, attempts, created_at)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE), 0, NOW())
     ON DUPLICATE KEY UPDATE
       code_hash = VALUES(code_hash),
       expires_at = VALUES(expires_at),
       attempts = 0,
       created_at = NOW()`,
    [user.id, hash]
  );

  await mailTransport.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to: user.email,
    subject: 'Campus 95 - Verify Your Email',
    text:
      `Welcome to Campus 95!\n\n` +
      `Your verification code is: ${otp}\n\n` +
      `This code expires in ${EMAIL_OTP_MINUTES} minutes.\n\n` +
      `If you did not create this account, ignore this email.`
  });
};


/* =================================================
   1. REGISTER WITH EMAIL VERIFICATION
   ================================================= */

app.post('/api/register', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  const role = req.body?.role;
  const rawStudentId =
    typeof req.body?.student_id === 'string' ? req.body.student_id.trim() : '';

  if (
    name.length < 2 ||
    name.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof password !== 'string' ||
    password.length < 8 ||
    password.length > 72 ||
    !['student', 'instructor'].includes(role)
  ) {
    return res.status(400).json({
      message: 'Enter valid details and a password of 8–72 characters.'
    });
  }

  try {
    const existing = await authQuery(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (existing.length) {
      return res.status(409).json({
        message: 'Email is already registered.'
      });
    }

    let finalStudentId = null;
    if (role === 'student') {
      if (rawStudentId) {
        finalStudentId = rawStudentId;
      } else {
        const rows = await authQuery(
          `SELECT COALESCE(MAX(id), 0) + 1 AS next_num FROM users WHERE role = 'student'`
        );
        finalStudentId = `STD-${String(rows[0].next_num).padStart(4, '0')}`;
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await authQuery(
      `INSERT INTO users
       (name, email, password, role, status, email_verified, student_id)
       VALUES (?, ?, ?, ?, 'pending', 0, ?)`,
      [name, email, passwordHash, role, finalStudentId]
    );

    let emailSent = true;

    try {
      await sendVerificationCode({
        id: result.insertId,
        email
      });
    } catch (mailError) {
      emailSent = false;
      console.error('Registration OTP email error:', mailError);
    }

    return res.status(201).json({
      message: emailSent
        ? 'Account created. Check your email for the verification code.'
        : 'Account created, but verification email could not be sent. Try Resend Code.',
      email,
      student_id: finalStudentId,
      verification_required: true,
      email_sent: emailSent
    });
  } catch (error) {
    console.error('Registration error:', error);

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'Email or Student ID is already registered.'
      });
    }

    return res.status(500).json({
      message: 'Registration failed.'
    });
  }
});


/* =================================================
   2. VERIFY EMAIL OTP
   ================================================= */

app.post('/api/auth/verify-email', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const code = String(req.body?.code || '').trim();

  if (!/^\d{6}$/.test(code)) {
    return res.status(400).json({
      message: 'Enter a valid 6-digit code.'
    });
  }

  try {
    const users = await authQuery(
      `SELECT id, email_verified
       FROM users WHERE email = ? LIMIT 1`,
      [email]
    );

    if (!users.length) {
      return res.status(400).json({
        message: 'Invalid or expired verification code.'
      });
    }

    const user = users[0];

    if (Number(user.email_verified) === 1) {
      return res.json({
        message: 'Email already verified.'
      });
    }

    // Atomically consume one verification attempt.
    const counter = await authQuery(
      `UPDATE email_verification_codes
       SET attempts = attempts + 1
       WHERE user_id = ?
         AND expires_at > NOW()
         AND attempts < ?`,
      [user.id, MAX_OTP_ATTEMPTS]
    );

    if (!counter.affectedRows) {
      return res.status(400).json({
        message: 'Code expired or attempts exceeded. Request a new code.'
      });
    }

    const rows = await authQuery(
      `SELECT code_hash
       FROM email_verification_codes
       WHERE user_id = ?
       LIMIT 1`,
      [user.id]
    );

    if (!rows.length) {
      return res.status(400).json({
        message: 'Invalid or expired verification code.'
      });
    }

    const valid = await bcrypt.compare(
      code,
      rows[0].code_hash
    );

    if (!valid) {
      return res.status(400).json({
        message: 'Incorrect verification code.'
      });
    }

    await authQuery(
      'UPDATE users SET email_verified = 1 WHERE id = ?',
      [user.id]
    );

    await authQuery(
      'DELETE FROM email_verification_codes WHERE user_id = ?',
      [user.id]
    );

    return res.json({
      message: 'Email verified! Your account is awaiting admin approval.'
    });
  } catch (error) {
    console.error('Email verification error:', error);

    return res.status(500).json({
      message: 'Could not verify email.'
    });
  }
});


/* =================================================
   3. RESEND VERIFICATION OTP
   ================================================= */

app.post('/api/auth/resend-otp', async (req, res) => {
  const email = normalizeEmail(req.body?.email);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({
      message: 'Enter a valid email.'
    });
  }

  const genericResponse = {
    message: 'If your account needs verification, a new code will be sent.'
  };

  try {
    const users = await authQuery(
      `SELECT id, email, email_verified
       FROM users WHERE email = ? LIMIT 1`,
      [email]
    );

    if (
      !users.length ||
      Number(users[0].email_verified) === 1
    ) {
      return res.json(genericResponse);
    }

    const codes = await authQuery(
      `SELECT created_at
       FROM email_verification_codes
       WHERE user_id = ?
       LIMIT 1`,
      [users[0].id]
    );

    if (codes.length) {
      const seconds = (
        Date.now() -
        new Date(codes[0].created_at).getTime()
      ) / 1000;

      if (seconds < 60) {
        return res.status(429).json({
          message: 'Please wait at least 60 seconds before resending.'
        });
      }
    }

    await sendVerificationCode(users[0]);

    return res.json(genericResponse);
  } catch (error) {
    console.error('Resend OTP error:', error);

    return res.status(500).json({
      message: 'Unable to resend code right now.'
    });
  }
});


/* =================================================
   4. SECURE LOGIN WITH JWT
   ================================================= */

app.post('/api/login', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  if (
    !email ||
    typeof password !== 'string' ||
    !password
  ) {
    return res.status(400).json({
      message: 'Email and password are required.'
    });
  }

  try {
    
const users = await authQuery(
  `SELECT id, name, email, password,
          role, status, email_verified
   FROM users
   WHERE email = ?
     AND is_deleted = 0
   LIMIT 1`,
  [email]
);


    if (!users.length) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    const user = users[0];
    const storedPassword = String(user.password || '');

    const isHashed =
      /^\$2[aby]\$/.test(storedPassword);

    let validPassword = false;

    if (isHashed) {
      validPassword = await bcrypt.compare(
        password,
        storedPassword
      );
    } else {
      // Temporary migration support for legacy accounts.
      // Remove after all plaintext passwords are migrated.
      const supplied = Buffer.from(password);
      const stored = Buffer.from(storedPassword);

      validPassword =
        supplied.length === stored.length &&
        crypto.timingSafeEqual(supplied, stored);
    }

    if (!validPassword) {
      return res.status(401).json({
        message: 'Invalid email or password.'
      });
    }

    // Upgrade legacy password immediately on successful login.
    if (!isHashed) {
      const upgraded = await bcrypt.hash(password, 12);

      await authQuery(
        'UPDATE users SET password = ? WHERE id = ?',
        [upgraded, user.id]
      );
    }

    if (Number(user.email_verified) !== 1) {
      return res.status(403).json({
        message: 'Please verify your email before logging in.',
        verification_required: true,
        email: user.email
      });
    }

    if (
      user.role !== 'admin' &&
      user.status !== 'approved'
    ) {
      return res.status(403).json({
        message: 'Your account is waiting for admin approval.'
      });
    }

    const token = createLoginToken(user);

    return res.json({
      message: 'Login successful!',
      token,
      token_type: 'Bearer',
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    });
  } catch (error) {
    console.error('Login error:', error);

    return res.status(500).json({
      message: 'Login failed.'
    });
  }
});




/* =================================================
   ADMIN — GET PENDING USERS (PROTECTED)
   ================================================= */

app.get(
  "/api/admin/pending-users",
  authenticateToken,
  authorizeRoles("admin"),
  (req, res) => {

    const sql = `
      SELECT
        id,
        name,
        email,
        role,
        status,
        email_verified
      FROM users
      WHERE status = 'pending'
      ORDER BY id DESC
    `;

    db.query(sql, (err, results) => {
      if (err) {
        console.error("Pending users error:", err);

        return res.status(500).json({
          message: "Failed to load pending users."
        });
      }

      return res.json(results);
    });
  }
);


/* =================================================
   ADMIN — APPROVE USER (PROTECTED)
   ================================================= */

app.put(
  "/api/admin/approve-user/:id",
  authenticateToken,
  authorizeRoles("admin"),
  (req, res) => {

    const userId = Number(req.params.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        message: "Invalid user ID."
      });
    }

    const sql = `
      UPDATE users
      SET status = 'approved'
      WHERE id = ?
        AND role IN ('student', 'instructor')
        AND email_verified = 1
        AND status = 'pending'
    `;

    db.query(sql, [userId], (err, result) => {

      if (err) {
        console.error("Approve user error:", err);

        return res.status(500).json({
          message: "Failed to approve user."
        });
      }

      if (result.affectedRows === 0) {
        return res.status(409).json({
          message:
            "User not found, not pending, or email not verified."
        });
      }

      return res.json({
        message: "User approved successfully!"
      });
    });
  }
);



/* ========== ADMIN DASHBOARD REAL STATISTICS ========== */

app.get('/api/admin/stats', (req, res) => {
  const query = `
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
        SELECT COUNT(*)
        FROM users
        WHERE status = 'pending'
          AND role IN ('student', 'instructor')
      ) AS pendingUsers
  `;

  db.query(query, (err, results) => {
    if (err) {
      console.error('Admin dashboard stats error:', err);

      return res.status(500).json({
        message: 'Failed to load admin statistics.'
      });
    }

    return res.json({
      totalStudents: Number(results[0].totalStudents),
      totalTeachers: Number(results[0].totalTeachers),
      activeCourses: Number(results[0].activeCourses),
      pendingUsers: Number(results[0].pendingUsers)
    });
  });
});


// ================= TEACHERS MODULE APIs =================

app.get('/api/teachers', (req, res) => {
  const query = "SELECT id, name, email, phone, qualification, specialisation, department, profile_photo, role, status FROM users WHERE role = 'instructor' AND is_deleted = 0";
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });

    const formattedTeachers = results.map(teacher => ({
      id: "TCH00" + teacher.id,
      databaseId: teacher.id,
      name: teacher.name,
      email: teacher.email,
      phone: teacher.phone || "Not Provided",
      qualification: teacher.qualification || "Not Provided",
      specialisation: teacher.specialisation || "Not Provided",
      department: teacher.department || "Not Provided",
      profilePhoto: teacher.profile_photo || "",
      status: teacher.status === 'approved' ? 'Active' : 'Pending'
    }));
    res.json(formattedTeachers);
  });
});

// ========== INSTRUCTOR DASHBOARD API ==========

// YAHAN NEW DASHBOARD API PASTE KAREIN

/* =========================================================
   INSTRUCTOR DASHBOARD — REAL MYSQL DATA
   GET /api/teacher/dashboard/:teacherId
   ========================================================= */

app.get('/api/teacher/dashboard/:teacherId', async (req, res) => {
  const teacherId = Number(req.params.teacherId);

  if (!Number.isSafeInteger(teacherId) || teacherId <= 0) {
    return res.status(400).json({
      message: 'Invalid instructor ID.'
    });
  }

  const runQuery = (sql, params = []) =>
    new Promise((resolve, reject) => {
      db.query(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });

  // Includes the primary instructor and other assigned instructors.
  const assignedBatchCondition = `
    (
      cb.instructor_id = ?
      OR EXISTS (
        SELECT 1
        FROM batch_instructors bi
        WHERE bi.batch_id = cb.id
          AND bi.instructor_id = ?
      )
    )
  `;

  try {
    const instructors = await runQuery(
      `SELECT id
       FROM users
       WHERE id = ? AND role = 'instructor'
       LIMIT 1`,
      [teacherId]
    );

    if (instructors.length === 0) {
      return res.status(404).json({
        message: 'Instructor not found.'
      });
    }

    const [
      courses,
      students,
      pendingReviews,
      exams,
      classes,
      submissions
    ] = await Promise.all([

      // 1. Assigned courses
      runQuery(
        `
        SELECT COUNT(DISTINCT cb.course_id) AS total
        FROM course_batches cb
        WHERE ${assignedBatchCondition}
        `,
        [teacherId, teacherId]
      ),

      // 2. Active enrolled students
      runQuery(
        `
        SELECT COUNT(DISTINCT ce.student_id) AS total
        FROM course_batches cb

        JOIN course_enrollments ce
          ON ce.course_batch_id = cb.id
         AND ce.status = 'Active'

        WHERE ${assignedBatchCondition}
        `,
        [teacherId, teacherId]
      ),

      // 3. Assignment submissions awaiting grading
      runQuery(
        `
        SELECT COUNT(DISTINCT s.id) AS total
        FROM assignment_submissions s

        JOIN assignments a
          ON a.id = s.assignment_id

        JOIN course_batches cb
          ON cb.id = a.course_batch_id

        JOIN course_enrollments ce
          ON ce.course_batch_id = cb.id
         AND ce.student_id = s.student_id
         AND ce.status = 'Active'

        WHERE ${assignedBatchCondition}
          AND s.status = 'Submitted'
        `,
        [teacherId, teacherId]
      ),

      // 4. Created exams
      runQuery(
        `
        SELECT COUNT(DISTINCT e.id) AS total
        FROM exams e

        JOIN course_batches cb
          ON cb.id = e.course_batch_id

        WHERE e.teacher_id = ?
          AND ${assignedBatchCondition}
        `,
        [teacherId, teacherId, teacherId]
      ),

      // 5. Upcoming online classes
      runQuery(
        `
        SELECT
          cs.id,
          c.title AS course_title,
          DATE_FORMAT(
            cs.session_date,
            '%Y-%m-%d'
          ) AS session_date,
          TIME_FORMAT(
            cs.start_time,
            '%H:%i:%s'
          ) AS start_time,
          cs.status

        FROM class_schedules cs

        JOIN course_batches cb
          ON cb.id = cs.course_batch_id

        JOIN courses c
          ON c.id = cb.course_id

        WHERE cs.instructor_id = ?
          AND ${assignedBatchCondition}
          AND TIMESTAMP(
            cs.session_date,
            cs.start_time
          ) > NOW()
          AND cs.status = 'Scheduled'

        ORDER BY
          cs.session_date ASC,
          cs.start_time ASC

        LIMIT 5
        `,
        [teacherId, teacherId, teacherId]
      ),

      // 6. Latest assignment submissions
      runQuery(
        `
        SELECT
          s.id AS submission_id,
          u.name AS student_name,
          a.title AS assignment_title,
          c.title AS course_title,
          s.status,
          DATE_FORMAT(
            s.submitted_at,
            '%Y-%m-%d %H:%i:%s'
          ) AS submitted_at

        FROM assignment_submissions s

        JOIN assignments a
          ON a.id = s.assignment_id

        JOIN course_batches cb
          ON cb.id = a.course_batch_id

        JOIN courses c
          ON c.id = cb.course_id

        JOIN users u
          ON u.id = s.student_id

        JOIN course_enrollments ce
          ON ce.course_batch_id = cb.id
         AND ce.student_id = s.student_id
         AND ce.status = 'Active'

        WHERE ${assignedBatchCondition}

        ORDER BY
          s.submitted_at DESC,
          s.id DESC

        LIMIT 5
        `,
        [teacherId, teacherId]
      )
    ]);

    return res.json({
      assignedCoursesCount:
        Number(courses[0]?.total || 0),

      activeStudentsCount:
        Number(students[0]?.total || 0),

      pendingAssignmentReviewsCount:
        Number(pendingReviews[0]?.total || 0),

      totalExamsCount:
        Number(exams[0]?.total || 0),

      upcomingClasses: classes,
      recentSubmissions: submissions
    });

  } catch (error) {
    console.error(
      'Instructor dashboard API error:',
      error
    );

    return res.status(500).json({
      message: 'Failed to load instructor dashboard.'
    });
  }
});

/// 4a. GET /api/teacher/salary-slips
app.get(
  "/api/teacher/salary-slips",
  authenticateToken,
  authorizeRoles("instructor", "teacher"),
  async (req, res) => {
    try {
      const teacherId = req.user?.id ?? req.user?.sub;
      const rows = await authQuery(
        `SELECT s.*, u.name AS teacher_name, u.email AS teacher_email
         FROM teacher_salary_slips s
         JOIN users u ON u.id = s.teacher_id
         WHERE s.teacher_id = ?
         ORDER BY s.salary_month DESC, s.id DESC`,
        [teacherId]
      );

      // Optional: latest slip ke liye ek baar email (agar abhi tak sent nahi hui)
      const latest = rows[0];
      if (latest && latest.teacher_email && !latest.email_sent_at) {
        const slipPayload = {
          ...latest,
          teacher_code: `TCH-${String(latest.teacher_id).padStart(5, "0")}`,
          month_label: formatSalaryMonthLabel(latest.salary_month),
        };
        sendSalarySlipEmail({
          slip: slipPayload,
          toEmail: latest.teacher_email,
          isPaid: latest.status === "Paid",
        })
          .then(() =>
            authQuery(
              "UPDATE teacher_salary_slips SET email_sent_at = NOW() WHERE id = ?",
              [latest.id]
            ).catch(() => {})
          )
          .catch((e) => console.error("Dashboard salary email failed:", e.message));
      }

      return res.json({ slips: rows });
    } catch (err) {
      console.error("Teacher salary slips error:", err);
      return res.status(500).json({ message: "Failed to load your salary slips." });
    }
  }
);
// 4b. GET /api/teacher/salary-slips/:id/pdf
app.get("/api/teacher/salary-slips/:id/pdf", authenticateToken, authorizeRoles("instructor", "teacher"), async (req, res) => {
  try {
    const [slip] = await authQuery(
      `SELECT s.*, u.name AS teacher_name
       FROM teacher_salary_slips s
       JOIN users u ON u.id = s.teacher_id
       WHERE s.id = ? AND s.teacher_id = ? LIMIT 1`,
      [req.params.id, req.user.id]
    );
    if (!slip) return res.status(404).json({ message: "Salary slip not found." });

    const pdfBuffer = await buildSalarySlipPdfBuffer({
      ...slip,
      teacher_code: `TCH-${String(slip.teacher_id).padStart(5, "0")}`,
      month_label: formatSalaryMonthLabel(slip.salary_month),
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${slip.slip_number}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    console.error("Salary PDF error:", err);
    return res.status(500).json({ message: "Failed to generate PDF." });
  }
});

// ========== EXISTING TEACHER PROFILE API ==========
// ISKO BILKUL CHANGE NAHI KARNA

app.get('/api/teacher/:id', (req, res) => {
  const teacherId = req.params.id;

  db.query(
    "SELECT id, name, email, phone, qualification, specialisation, department, profile_photo, role, status FROM users WHERE id = ? AND role = 'instructor'",
    [teacherId],
    (err, results) => {
      if (err || results.length === 0) {
        return res.status(404).json({
          message: "Teacher not found"
        });
      }

      res.json(results[0]);
    }
  );
});


app.put('/api/teacher/update-profile/:id', (req, res) => {
  const teacherId = req.params.id;
  const { phone, qualification, specialisation, department, profile_photo } = req.body;
  const query = `
    UPDATE users 
    SET phone = ?, qualification = ?, specialisation = ?, department = ?, profile_photo = ? 
    WHERE id = ? AND role = 'instructor'
  `;
  db.query(query, [phone, qualification, specialisation, department, profile_photo, teacherId], (err, result) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json({ message: 'Profile updated successfully!' });
  });
});

app.put('/api/admin/update-teacher/:id', (req, res) => {
  const teacherId = req.params.id;
  const { phone, qualification, specialisation, department } = req.body;
  const query = `
    UPDATE users 
    SET phone = ?, qualification = ?, specialisation = ?, department = ? 
    WHERE id = ?
  `;
  db.query(query, [phone, qualification, specialisation, department, teacherId], (err, result) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json({ message: "Teacher updated successfully!" });
  });
});

/* ============================================
   ADMIN — ARCHIVE STUDENT OR INSTRUCTOR
   ============================================ */

app.delete(
  "/api/admin/delete-user/:id",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    const userId = Number(req.params.id);

    if (
      !Number.isSafeInteger(userId) ||
      userId <= 0
    ) {
      return res.status(400).json({
        message: "Invalid user ID."
      });
    }

    try {
      const users = await authQuery(
        `SELECT id, name, role, is_deleted
         FROM users
         WHERE id = ?
         LIMIT 1`,
        [userId]
      );

      if (!users.length) {
        return res.status(404).json({
          message: "User not found."
        });
      }

      const user = users[0];

      // Never delete administrators from this API.
      if (!["student", "instructor"].includes(user.role)) {
        return res.status(403).json({
          message:
            "Only Student and Instructor accounts can be removed."
        });
      }

      if (Number(user.is_deleted) === 1) {
        return res.status(409).json({
          message: "This account is already removed."
        });
      }

      const result = await authQuery(
        `UPDATE users
         SET is_deleted = 1
         WHERE id = ?
           AND role IN ('student', 'instructor')
           AND is_deleted = 0`,
        [userId]
      );

      if (result.affectedRows !== 1) {
        return res.status(409).json({
          message: "Unable to remove this account."
        });
      }

      return res.json({
        message: `${user.role === "student"
          ? "Student"
          : "Teacher"} account removed successfully.`,
        user_id: userId,
        removed: true
      });

    } catch (error) {
      console.error("Admin remove user error:", error);

      return res.status(500).json({
        message: "Failed to remove user."
      });
    }
  }
);
};
