module.exports = (ctx) => {
const { app, authenticateToken, authorizeRoles, db, fs, receiptUpload } = ctx;
const generateReceiptNumber = (...args) => ctx.generateReceiptNumber(...args);

// ================= COURSES & BATCHES AUTHORITATIVE MODULE APIs =================

app.post('/api/admin/courses', (req, res) => {
  const { title, description, learning_objectives, schedule, thumbnail, fee, category, level, duration } = req.body;
  const cleanTitle = String(title || '').trim();

  const dupCheck = `
    SELECT id FROM courses
    WHERE LOWER(TRIM(title)) = LOWER(?)
      AND proposed_by IS NULL
      AND created_at >= DATE_SUB(NOW(), INTERVAL 15 SECOND)
    LIMIT 1
  `;

  db.query(dupCheck, [cleanTitle], (dupErr, existing) => {
    if (!dupErr && existing && existing.length > 0) {
      return res.status(200).json({ message: "Course created and published successfully by Admin!" });
    }

    const code = 'CRS-' + Math.floor(1000 + Math.random() * 9000);
    const query = `
      INSERT INTO courses (title, code, description, learning_objectives, schedule, thumbnail, fee, category, level, duration, status, proposed_by) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Published', NULL)
    `;
    db.query(query, [cleanTitle, code, description, learning_objectives || '', schedule || '', thumbnail || '', fee || 0, category || 'Academics', level || 'Beginner', duration || '4 Weeks'], (err, result) => {
      if (err) return res.status(500).json({ message: "Database error", error: err });
      res.status(201).json({ message: "Course created and published successfully by Admin!" });
    });
  });
});

app.post('/api/instructor/propose-course', (req, res) => {
  const { title, description, learning_objectives, schedule, thumbnail, fee, category, level, duration, instructor_id } = req.body;
  const cleanTitle = String(title || '').trim();

  const dupCheck = `
    SELECT id FROM courses
    WHERE LOWER(TRIM(title)) = LOWER(?)
      AND proposed_by = ?
      AND created_at >= DATE_SUB(NOW(), INTERVAL 15 SECOND)
    LIMIT 1
  `;

  db.query(dupCheck, [cleanTitle, instructor_id], (dupErr, existing) => {
    if (!dupErr && existing && existing.length > 0) {
      return res.status(200).json({ message: "Course proposed successfully! Waiting for Admin approval." });
    }

    const code = 'CRS-' + Math.floor(1000 + Math.random() * 9000);
    const query = `
      INSERT INTO courses (title, code, description, learning_objectives, schedule, thumbnail, fee, category, level, duration, status, proposed_by) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Approval', ?)
    `;
    db.query(query, [cleanTitle, code, description, learning_objectives || '', schedule || '', thumbnail || '', fee || 0, category || 'Academics', level || 'Beginner', duration || '4 Weeks', instructor_id], (err, result) => {
      if (err) return res.status(500).json({ message: "Database error", error: err });
      res.status(201).json({ message: "Course proposed successfully! Waiting for Admin approval." });
    });
  });
});

app.get('/api/admin/courses', (req, res) => {
  const query = `
    SELECT c.*, MAX(u.name) AS proposer_name, 
           GROUP_CONCAT(DISTINCT inst.name SEPARATOR ', ') AS assigned_instructors
    FROM courses c
    LEFT JOIN users u ON c.proposed_by = u.id
    LEFT JOIN course_batches cb ON cb.course_id = c.id
    LEFT JOIN batch_instructors bi ON bi.batch_id = cb.id
    LEFT JOIN users inst ON inst.id = bi.instructor_id OR inst.id = cb.instructor_id
    GROUP BY c.id
    ORDER BY c.id DESC
  `;
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json(results);
  });
});

app.get('/api/admin/pending-courses', (req, res) => {
  const query = `
    SELECT c.*, u.name AS proposer_name 
    FROM courses c
    LEFT JOIN users u ON c.proposed_by = u.id
    WHERE c.status = 'Pending Approval'
  `;
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json(results);
  });
});

app.put('/api/admin/course-status/:id', (req, res) => {
  const courseId = Number(req.params.id);
  const { status, fee } = req.body;
  const query = `UPDATE courses SET status = ?, fee = ? WHERE id = ?`;

  db.query(query, [status, fee || 0, courseId], (err) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });

    if (status !== 'Published') {
      return res.json({ message: `Course status updated to ${status}.` });
    }

    // Automatically assign the proposing instructor to a default batch if none exists yet.
    db.query(
      `SELECT proposed_by, schedule FROM courses WHERE id = ? LIMIT 1`,
      [courseId],
      (courseErr, courses) => {
        const proposerId = !courseErr && courses.length ? Number(courses[0].proposed_by) : 0;

        if (!proposerId) {
          return res.json({
            message: `Course approved, published, and fee set to $${fee || 0} successfully!`,
          });
        }

        db.query(
          `SELECT id FROM course_batches WHERE course_id = ? LIMIT 1`,
          [courseId],
          (batchCheckErr, existingBatches) => {
            if (batchCheckErr || existingBatches.length > 0) {
              return res.json({
                message: `Course approved, published, and fee set to $${fee || 0} successfully!`,
              });
            }

            const timingDays = courses[0].schedule?.trim() || "Mon, Wed, Fri";

            db.query(
              `INSERT INTO course_batches (course_id, instructor_id, timing_days, start_time, end_time, capacity, start_date)
               VALUES (?, ?, ?, '10:00 AM', '11:30 AM', 30, CURDATE())`,
              [courseId, proposerId, timingDays],
              (insertErr, batchResult) => {
                if (!insertErr && batchResult?.insertId) {
                  db.query(
                    `INSERT IGNORE INTO batch_instructors (batch_id, instructor_id) VALUES (?, ?)`,
                    [batchResult.insertId, proposerId]
                  );
                }

                return res.json({
                  message: `Course approved, published, assigned to proposer instructor, and fee set to $${fee || 0} successfully!`,
                });
              }
            );
          }
        );
      }
    );
  });
});

app.put('/api/admin/update-course/:id', (req, res) => {
  const courseId = req.params.id;
  const { fee, status, level } = req.body;
  const query = `UPDATE courses SET fee = ?, status = ?, level = ? WHERE id = ?`;
  db.query(query, [fee, status, level, courseId], (err, result) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json({ message: "Course updated and managed successfully by Admin!" });
  });
});

app.post('/api/admin/course-batches', (req, res) => {
  const { course_id, instructor_ids, timing_days, start_time, end_time, capacity, start_date } = req.body;
  const batchQuery = `
    INSERT INTO course_batches (course_id, instructor_id, timing_days, start_time, end_time, capacity, start_date)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;
  const primaryInstructorId = instructor_ids && instructor_ids.length > 0 ? Number(instructor_ids[0]) : null;

  db.query(batchQuery, [course_id, primaryInstructorId, timing_days, start_time, end_time, capacity, start_date], (err, result) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    
    const batchId = result.insertId;
    if (instructor_ids && instructor_ids.length > 0) {
      const instructorValues = instructor_ids.map(id => [batchId, Number(id)]);
      const multiInstructorQuery = `INSERT IGNORE INTO batch_instructors (batch_id, instructor_id) VALUES ?`;
      db.query(multiInstructorQuery, [instructorValues], (multiErr) => {
        if (multiErr) return res.status(500).json({ message: "Failed to assign instructors", error: multiErr });
        res.status(201).json({ message: "Batch created & instructors assigned successfully!" });
      });
    } else {
      res.status(201).json({ message: "Batch created successfully!" });
    }
  });
});

// ADMIN - Delete Course
app.delete('/api/admin/courses/:id', (req, res) => {
  const courseId = req.params.id;

  const query = "DELETE FROM courses WHERE id = ?";

  db.query(query, [courseId], (err, result) => {
    if (err) {
      console.error("Course deletion error:", err);
      return res.status(500).json({
        message: "Failed to delete course",
        error: err.message
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Course not found"
      });
    }

    res.json({
      message: "Course deleted successfully!"
    });
  });
});


app.get('/api/course-batches/:courseId', (req, res) => {
  const courseId = req.params.courseId;
  const query = `
    SELECT cb.*, u.name AS instructor_name, u.qualification, u.specialisation,
           (SELECT COUNT(*) FROM course_enrollments ce WHERE ce.course_batch_id = cb.id AND ce.status = 'Active') AS current_enrolled
    FROM course_batches cb
    JOIN users u ON cb.instructor_id = u.id
    WHERE cb.course_id = ?
  `;
  db.query(query, [courseId], (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    if (req.user?.role === 'admin') return res.json(results);
    // Student ko seats ki koi maloomat nahi jati; bhari hui timing list mein nahi aati
    res.json(results
      .filter((b) => !Number(b.capacity) || Number(b.current_enrolled) < Number(b.capacity))
      .map(({ capacity, current_enrolled, ...batch }) => batch));
  });
});

app.get('/api/admin/course-batches/:courseId', (req, res) => {
  const courseId = req.params.courseId;
  const query = `
    SELECT cb.*, 
           GROUP_CONCAT(u.name SEPARATOR ', ') AS instructor_names,
           GROUP_CONCAT(u.id SEPARATOR ',') AS assigned_instructor_ids
    FROM course_batches cb
    LEFT JOIN batch_instructors bi ON bi.batch_id = cb.id
    LEFT JOIN users u ON u.id = bi.instructor_id
    WHERE cb.course_id = ?
    GROUP BY cb.id
  `;
  db.query(query, [courseId], (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json(results);
  });
});
// STUDENT - Get Active Payment Methods
app.get('/api/payment-settings', (req, res) => {
  const query = `
    SELECT id, payment_method, account_title,
           account_number, bank_name, iban, instructions
    FROM payment_settings
    WHERE is_active = 1
    ORDER BY id ASC
  `;

  db.query(query, (err, results) => {
    if (err) {
      return res.status(500).json({
        message: "Failed to load payment methods"
      });
    }

    res.json(results);
  });
});

// STUDENT - Submit Enrollment with Payment Proof
// STUDENT - Enroll with Payment Receipt
app.post('/api/student/enroll-batch',
  authenticateToken,
  authorizeRoles("student"),
  (req, res) => {

  receiptUpload.single('receipt')(req, res, (uploadErr) => {

    if (uploadErr) {
      return res.status(400).json({
        message: uploadErr.message
      });
    }

    const {
      student_id,
      course_batch_id,
      payment_method,
      transaction_id
    } = req.body;

    const receipt = req.file;

    const removeReceipt = (receipt) => {
  if (!receipt) return;
  if (receipt.path) {
    fs.unlink(receipt.path, () => {});
  }
};

    if (
      !student_id ||
      !course_batch_id ||
      !payment_method ||
      !transaction_id?.trim() ||
      !receipt
    ) {
      removeReceipt();
      return res.status(400).json({
        message: "All payment details and receipt are required."
      });
    }

    const studentId = Number(student_id);
    const batchId = Number(course_batch_id);

    if (
      !Number.isInteger(studentId) || studentId <= 0 ||
      !Number.isInteger(batchId) || batchId <= 0
    ) {
      removeReceipt();
      return res.status(400).json({
        message: "Please select a class timing."
      });
    }

    // SECURITY: Student can enroll only themselves.
if (studentId !== req.user.id) {
  removeReceipt();

  return res.status(403).json({
    message: "You cannot enroll another student."
  });
}

    const paymentQuery = `
      SELECT id FROM payment_settings
      WHERE payment_method = ? AND is_active = 1
    `;

    db.query(paymentQuery, [payment_method], (paymentErr, methods) => {

      if (paymentErr || methods.length === 0) {
        removeReceipt();
        return res.status(400).json({
          message: "Selected payment method is unavailable."
        });
      }

      const checkQuery = `
        SELECT cb.capacity,
          (SELECT COUNT(*)
           FROM course_enrollments ce
           WHERE ce.course_batch_id = cb.id
           AND ce.status IN ('Active', 'Pending Payment Verification')
          ) AS enrolled_count,
          (SELECT COUNT(*)
           FROM course_enrollments ce
           WHERE ce.course_batch_id = cb.id
           AND ce.student_id = ?
          ) AS already_enrolled
        FROM course_batches cb
        WHERE cb.id = ?
      `;

      db.query(checkQuery, [studentId, batchId], (err, results) => {

        if (err) {
          removeReceipt();
          return res.status(500).json({ message: "Database error" });
        }

        if (results.length === 0) {
          removeReceipt();
          return res.status(404).json({ message: "Class timing not found." });
        }

        const batch = results[0];

        if (batch.already_enrolled > 0) {
          removeReceipt();
          return res.status(400).json({
            message: "You already have an enrollment request for this course."
          });
        }

        if (batch.enrolled_count >= batch.capacity) {
          removeReceipt();
          return res.status(400).json({
            message: "This class timing is not available. Please choose another."
          });
        }

        const receiptDataUrl = `data:${receipt.mimetype};base64,${receipt.buffer.toString('base64')}`;

        const insertQuery = `
          INSERT INTO course_enrollments
          (student_id, course_batch_id, payment_method,
           transaction_id, payment_proof, status)
          VALUES (?, ?, ?, ?, ?, 'Pending Payment Verification')
        `;

        db.query(
          insertQuery,
          [
            studentId,
            batchId,
            payment_method,
            transaction_id.trim(),
            receiptDataUrl
          ],
          (insertErr, result) => {

            if (insertErr) {
              removeReceipt();
              console.error("Enrollment error:", insertErr);

              return res.status(500).json({
                message: "Failed to submit enrollment request."
              });
            }

            res.status(201).json({
              message: "Payment submitted! Waiting for Admin approval.",
              enrollment_id: result.insertId,
              status: "Pending Payment Verification"
            });
          }
        );
      });
    });
  });
});

app.get('/api/admin/pending-enrollments', (req, res) => {
  const query = `
    SELECT ce.*, u.name AS student_name, u.email AS student_email, 
           c.title AS course_title, cb.timing_days, cb.start_time, inst.name AS instructor_name
    FROM course_enrollments ce
    JOIN users u ON ce.student_id = u.id
    JOIN course_batches cb ON ce.course_batch_id = cb.id
    JOIN courses c ON cb.course_id = c.id
    JOIN users inst ON cb.instructor_id = inst.id
    WHERE ce.status = 'Pending Payment Verification'
  `;
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });
    res.json(results);
  });
});

app.put('/api/admin/verify-enrollment/:id', (req, res) => {
  const enrollmentId = req.params.id;
  const { status, rejection_reason } = req.body;
  const adminId = req.user?.id || null;
  const query = `UPDATE course_enrollments SET status = ?, rejection_reason = ? WHERE id = ?`;

  db.query(query, [status, rejection_reason || '', enrollmentId], (err, result) => {
    if (err) return res.status(500).json({ message: "Database error", error: err });

    if (status === 'Active') {
      const syncUserSql = `
        UPDATE users u
        JOIN (
          SELECT 
            ce.student_id,
            GROUP_CONCAT(DISTINCT c.title ORDER BY ce.enrolled_at ASC SEPARATOR ', ') AS courses,
            DATE_FORMAT(MIN(ce.enrolled_at), '%Y-%m-%d') AS join_date,
            SUM(COALESCE(c.fee, 0)) AS total_fee
          FROM course_enrollments ce
          JOIN course_batches cb ON cb.id = ce.course_batch_id
          JOIN courses c ON c.id = cb.course_id
          WHERE ce.student_id = (SELECT student_id FROM course_enrollments WHERE id = ?)
            AND ce.status = 'Active'
          GROUP BY ce.student_id
        ) data ON data.student_id = u.id
        SET 
          u.course_class = data.courses,
          u.joining_date = COALESCE(NULLIF(u.joining_date, ''), data.join_date),
          u.fee = data.total_fee,
          u.payment_status = 'Paid'
      `;
      db.query(syncUserSql, [enrollmentId], (syncErr) => {
        if (syncErr) console.error("User profile sync error:", syncErr);
      });

      // Matching invoice ko bhi 'Paid' + receipt_number ke sath update karein
      const findInvoiceSql = `
        SELECT i.id, i.student_id
        FROM course_enrollments ce
        JOIN course_batches cb ON cb.id = ce.course_batch_id
        JOIN courses c ON c.id = cb.course_id
        JOIN invoices i
          ON i.student_id = ce.student_id
         AND i.status IN ('Pending Verification', 'Unpaid', 'Overdue', 'Rejected')
         AND (i.course_title = c.title OR i.course_title LIKE CONCAT('%', c.title, '%'))
        WHERE ce.id = ?
        ORDER BY i.id DESC
        LIMIT 1
      `;
      db.query(findInvoiceSql, [enrollmentId], (invErr, invRows) => {
        if (!invErr && invRows && invRows.length > 0) {
          const inv = invRows[0];
          const receiptNo = generateReceiptNumber(inv.id);
          db.query(
            `UPDATE invoices
             SET status = 'Paid',
                 receipt_number = ?,
                 verified_by = ?,
                 verified_at = NOW(),
                 rejection_reason = NULL
             WHERE id = ?`,
            [receiptNo, adminId, inv.id],
            (updErr) => {
              if (updErr) console.error("Invoice sync error:", updErr);
            }
          );
        }
      });
    } else if (status === 'Rejected') {
      // Agar admin reject kare to invoice ko bhi 'Rejected' mark karein
      const rejectInvoiceSql = `
        UPDATE invoices i
        JOIN course_enrollments ce ON ce.student_id = i.student_id
        JOIN course_batches cb ON cb.id = ce.course_batch_id
        JOIN courses c ON c.id = cb.course_id
        SET i.status = 'Rejected',
            i.rejection_reason = ?,
            i.verified_by = ?,
            i.verified_at = NOW()
        WHERE ce.id = ?
          AND i.status = 'Pending Verification'
          AND (i.course_title = c.title OR i.course_title LIKE CONCAT('%', c.title, '%'))
      `;
      db.query(rejectInvoiceSql, [rejection_reason || '', adminId, enrollmentId], (rejErr) => {
        if (rejErr) console.error("Invoice reject sync error:", rejErr);
      });
    }

    res.json({ message: `Enrollment status updated to ${status} successfully!` });
  });
});
};
