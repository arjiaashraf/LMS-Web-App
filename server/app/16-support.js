module.exports = (ctx) => {
const { app, authQuery, authenticateToken, authorizeRoles, bcrypt, crypto, db, mailTransport } = ctx;

// 1. Send 6-digit reset code to registered email
app.post('/api/forgot-password', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) {
    return res.status(400).json({ message: 'Email is required.' });
  }

  db.query(
    `SELECT id, name, email, status, email_verified, is_deleted
     FROM users
     WHERE LOWER(email) = ?
     LIMIT 1`,
    [email],
    async (err, rows) => {
      if (err) {
        console.error('Forgot password lookup error:', err);
        return res.status(500).json({ message: 'Unable to process request.' });
      }

      // Security ke liye hamesha generic success response dein
      const genericMsg = {
        message: 'If this email is registered, a password reset code has been sent.'
      };

      if (!rows.length || Number(rows[0].is_deleted) === 1) {
        return res.json(genericMsg);
      }

      const user = rows[0];
      const code = String(crypto.randomInt(100000, 999999));
      const codeHash = await bcrypt.hash(code, 10);

      db.query(
        `INSERT INTO password_reset_codes (user_id, code_hash, expires_at, attempts)
         VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE), 0)
         ON DUPLICATE KEY UPDATE
           code_hash = VALUES(code_hash),
           expires_at = VALUES(expires_at),
           attempts = 0`,
        [user.id, codeHash],
        async (saveErr) => {
          if (saveErr) {
            console.error('Save reset code error:', saveErr);
            return res.status(500).json({ message: 'Failed to generate reset code.' });
          }

          try {
            await mailTransport.sendMail({
              from: process.env.EMAIL_FROM || process.env.SMTP_USER,
              to: user.email,
              subject: 'Campus 95 - Password Reset Code',
              text:
                `Hello ${user.name || 'User'},\n\n` +
                `Your password reset code is: ${code}\n\n` +
                `This code expires in 15 minutes.\n\n` +
                `If you did not request a password reset, ignore this email.`
            });
          } catch (mailErr) {
            console.error('Reset email send error:', mailErr);
          }

          return res.json(genericMsg);
        }
      );
    }
  );
});

// 2. Verify code & update password with bcrypt hash
app.post('/api/reset-password', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const code = String(req.body?.code || '').trim();
  const newPassword = String(req.body?.newPassword || '');

  if (!email || !code || !newPassword) {
    return res.status(400).json({
      message: 'Email, reset code, and new password are required.'
    });
  }

  if (newPassword.length < 8 || newPassword.length > 72) {
    return res.status(400).json({
      message: 'New password must be between 8 and 72 characters.'
    });
  }

  try {
    const rows = await authQuery(
      `SELECT
         u.id AS user_id,
         prc.code_hash,
         prc.attempts,
         (prc.expires_at > NOW()) AS is_valid_time
       FROM users u
       JOIN password_reset_codes prc
         ON prc.user_id = u.id
       WHERE LOWER(u.email) = ?
         AND COALESCE(u.is_deleted, 0) = 0
       LIMIT 1`,
      [email]
    );

    if (!rows.length || Number(rows[0].is_valid_time) !== 1) {
      return res.status(400).json({
        message: 'Invalid or expired reset code.'
      });
    }

    const record = rows[0];
    const targetUserId = Number(record.user_id);

    if (!Number.isSafeInteger(targetUserId) || targetUserId <= 0) {
      return res.status(400).json({
        message: 'Invalid user account.'
      });
    }

    if (Number(record.attempts) >= 5) {
      return res.status(429).json({
        message: 'Too many invalid code attempts. Request a new code.'
      });
    }

    const matches = await bcrypt.compare(code, record.code_hash);
    if (!matches) {
      await authQuery(
        `UPDATE password_reset_codes
         SET attempts = attempts + 1
         WHERE user_id = ?`,
        [targetUserId]
      );

      return res.status(400).json({
        message: 'Invalid reset code.'
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    const updateResult = await authQuery(
      `UPDATE users
       SET password = ?
       WHERE id = ?
         AND COALESCE(is_deleted, 0) = 0`,
      [hashedPassword, targetUserId]
    );

    if (!updateResult || Number(updateResult.affectedRows) < 1) {
      return res.status(400).json({
        message: 'Password could not be updated.'
      });
    }

    await authQuery(
      `DELETE FROM password_reset_codes
       WHERE user_id = ?`,
      [targetUserId]
    );

    return res.json({
      message: 'Password reset successfully. You can now log in.'
    });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({
      message: 'Failed to reset password.'
    });
  }
});

app.get(
  "/api/admin/students/export-excel",
  authenticateToken,
  authorizeRoles("admin"),
  (req, res) => {
    const query = `
      SELECT 
        CONCAT('STU-00', u.id) AS Student_ID,
        u.name AS Name,
        u.family_name AS Family_Name,
        u.email AS Email,
        COALESCE(NULLIF(u.whatsapp, ''), u.phone) AS WhatsApp,
        u.age AS Age,
        u.grade AS Grade,
        COALESCE(NULLIF(enr.enrolled_courses, ''), u.course_class) AS Course_Class,
        COALESCE(NULLIF(enr.total_fee, ''), u.fee, 0) AS Fee,
        CASE 
          WHEN enr.active_count > 0 THEN 'Paid'
          WHEN enr.pending_count > 0 THEN 'Pending Verification'
          ELSE COALESCE(NULLIF(u.payment_status, ''), 'Unpaid')
        END AS Payment_Status,
        COALESCE(enr.first_joining_date, NULLIF(u.joining_date, '')) AS Joining_Date,
        u.country AS Country,
        u.state AS State,
        u.teams_id AS Teams_ID,
        u.account_status AS Status
      FROM users u
      LEFT JOIN (
        SELECT 
          ce.student_id,
          GROUP_CONCAT(DISTINCT c.title ORDER BY ce.enrolled_at ASC SEPARATOR ', ') AS enrolled_courses,
          SUM(CASE WHEN ce.status = 'Active' THEN 1 ELSE 0 END) AS active_count,
          SUM(CASE WHEN ce.status = 'Pending Payment Verification' THEN 1 ELSE 0 END) AS pending_count,
          DATE_FORMAT(MIN(CASE WHEN ce.status = 'Active' THEN ce.enrolled_at END), '%Y-%m-%d') AS first_joining_date,
          SUM(CASE WHEN ce.status = 'Active' THEN COALESCE(c.fee, 0) ELSE 0 END) AS total_fee
        FROM course_enrollments ce
        JOIN course_batches cb ON cb.id = ce.course_batch_id
        JOIN courses c ON c.id = cb.course_id
        WHERE ce.status IN ('Active', 'Pending Payment Verification')
        GROUP BY ce.student_id
      ) enr ON enr.student_id = u.id
      WHERE u.role = 'student' AND u.status = 'approved' AND u.is_deleted = 0
    `;

    db.query(query, (err, results) => {
      if (err) return res.status(500).json({ message: "Database error", error: err });

      const headers = [
        "Student_ID", "Name", "Family_Name", "Email", "WhatsApp",
        "Age", "Grade", "Course_Class", "Fee", "Payment_Status",
        "Joining_Date", "Country", "State", "Teams_ID", "Status"
      ];

      const escapeCsv = (val) => {
        const str = val === null || val === undefined ? "" : String(val);
        return `"${str.replace(/"/g, '""')}"`;
      };

      const csvRows = [
        headers.join(","),
        ...results.map((row) => headers.map((h) => escapeCsv(row[h])).join(","))
      ];

      const csvContent = "\uFEFF" + csvRows.join("\r\n");

      res.setHeader("Content-Disposition", 'attachment; filename="Students_List.csv"');
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.send(csvContent);
    });
  }
);

// =====================================
// COMPLAINTS SYSTEM (STUDENT, INSTRUCTOR & ADMIN)
// =====================================

const ensureComplaintsTable = () => {
  const createSql = `
    CREATE TABLE IF NOT EXISTS complaints (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      user_role ENUM('student', 'instructor') NOT NULL,
      category VARCHAR(100) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      status ENUM('Pending', 'In Progress', 'Resolved') DEFAULT 'Pending',
      admin_reply TEXT NULL,
      replied_at DATETIME NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `;
  db.query(createSql, (err) => {
    if (err) console.error('Ensure complaints table error:', err);
  });
};

ensureComplaintsTable();

const handleCreateComplaint = (expectedRole) => (req, res) => {
  const { user_id, category, subject, message } = req.body;
  const userId = Number(user_id);

  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  if (!category || !subject || !subject.trim() || !message || !message.trim()) {
    return res.status(400).json({ message: 'Category, subject, and message are required' });
  }

  const insertQuery = `
    INSERT INTO complaints (user_id, user_role, category, subject, message, status)
    VALUES (?, ?, ?, ?, ?, 'Pending')
  `;

  db.query(
    insertQuery,
    [userId, expectedRole, category.trim(), subject.trim().slice(0, 255), message.trim()],
    (err, result) => {
      if (err) {
        console.error('Submit complaint error:', err);
        return res.status(500).json({ message: 'Failed to submit complaint' });
      }
      res.status(201).json({
        message: 'Complaint submitted successfully',
        complaint_id: result.insertId,
      });
    }
  );
};

const handleGetUserComplaints = (expectedRole) => (req, res) => {
  const userId = Number(req.params.userId);

  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  const query = `
    SELECT
      id,
      user_id,
      user_role,
      category,
      subject,
      message,
      status,
      admin_reply,
      replied_at,
      created_at
    FROM complaints
    WHERE user_id = ? AND user_role = ?
    ORDER BY created_at DESC, id DESC
  `;

  db.query(query, [userId, expectedRole], (err, results) => {
    if (err) {
      console.error('Fetch user complaints error:', err);
      return res.status(500).json({ message: 'Failed to load complaints' });
    }
    res.json(results);
  });
};

// STUDENT COMPLAINT ROUTES
app.post('/api/student/complaints', handleCreateComplaint('student'));
app.get('/api/student/complaints/:userId', handleGetUserComplaints('student'));

// INSTRUCTOR COMPLAINT ROUTES
app.post('/api/teacher/complaints', handleCreateComplaint('instructor'));
app.get('/api/teacher/complaints/:userId', handleGetUserComplaints('instructor'));

// ADMIN COMPLAINT ROUTES
app.get('/api/admin/complaints', (req, res) => {
  const query = `
    SELECT
      c.id,
      c.user_id,
      c.user_role,
      u.name AS user_name,
      u.email AS user_email,
      c.category,
      c.subject,
      c.message,
      c.status,
      c.admin_reply,
      c.replied_at,
      c.created_at
    FROM complaints c
    JOIN users u ON u.id = c.user_id
    ORDER BY
      FIELD(c.status, 'Pending', 'In Progress', 'Resolved'),
      c.created_at DESC,
      c.id DESC
  `;

  db.query(query, (err, results) => {
    if (err) {
      console.error('Admin fetch complaints error:', err);
      return res.status(500).json({ message: 'Failed to load complaints' });
    }
    res.json(results);
  });
});

app.put('/api/admin/complaints/:id/respond', (req, res) => {
  const complaintId = Number(req.params.id);
  const { status, admin_reply } = req.body;

  if (!Number.isInteger(complaintId) || complaintId <= 0) {
    return res.status(400).json({ message: 'Invalid complaint ID' });
  }

  const allowedStatuses = ['Pending', 'In Progress', 'Resolved'];
  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid complaint status' });
  }

  const cleanReply =
    typeof admin_reply === 'string' && admin_reply.trim()
      ? admin_reply.trim()
      : null;

  const updateQuery = `
    UPDATE complaints
    SET
      status = ?,
      admin_reply = ?,
      replied_at = CASE WHEN ? IS NOT NULL THEN NOW() ELSE replied_at END
    WHERE id = ?
  `;

  db.query(
    updateQuery,
    [status, cleanReply, cleanReply, complaintId],
    (err, result) => {
      if (err) {
        console.error('Admin reply complaint error:', err);
        return res.status(500).json({ message: 'Failed to update complaint' });
      }
      if (result.affectedRows === 0) {
        return res.status(404).json({ message: 'Complaint not found' });
      }
      res.json({ message: 'Complaint response saved successfully' });
    }
  );
});
};
