module.exports = (ctx) => {
const { app, authQuery, notify, receiptUpload } = ctx;
const sendInvoiceEmail = (...args) => ctx.sendInvoiceEmail(...args);

// ===== HELPER: Unique Invoice / Receipt Numbers =====
function generateInvoiceNumber(insertId) {
  const year = new Date().getFullYear();
  return `INV-${year}-${String(insertId).padStart(4, '0')}`;
}
function generateReceiptNumber(insertId) {
  const year = new Date().getFullYear();
  return `RCP-${year}-${String(insertId).padStart(4, '0')}`;
}

// ===== AUTO-LOCK JOB (NO GRACE PERIOD) =====
async function runAutoLockCheck() {
  const settingsRows = await authQuery('SELECT * FROM finance_settings WHERE id = 1');
  const settings = settingsRows[0];
  if (!settings || !settings.auto_lock_enabled) return;

  // Mark expired Unpaid/Rejected invoices as Overdue
  await authQuery(`
    UPDATE invoices
    SET status = 'Overdue'
    WHERE status IN ('Unpaid', 'Rejected')
      AND CONCAT(due_date, ' ', due_time) < NOW()
  `);

  // Lock students with Overdue invoices ONLY if they have NO Pending Verification submission
  const toLock = await authQuery(`
    SELECT DISTINCT i.student_id, i.id AS invoice_id
    FROM invoices i
    WHERE i.status = 'Overdue'
      AND NOT EXISTS (
        SELECT 1 FROM invoices p
        WHERE p.student_id = i.student_id AND p.status = 'Pending Verification'
      )
  `);

  for (const row of toLock) {
    const u = await authQuery('SELECT lms_locked FROM users WHERE id = ?', [row.student_id]);
    if (u.length && !u[0].lms_locked) {
      await authQuery(
        `UPDATE users SET lms_locked = 1, lms_lock_reason = 'Auto-locked: Overdue invoice (No grace period)', lms_locked_at = NOW() WHERE id = ?`,
        [row.student_id]
      );
      await authQuery(
        `INSERT INTO finance_audit_logs (student_id, invoice_id, action, reason) VALUES (?, ?, 'AUTO_LOCK', 'Invoice due date expired without verified payment')`,
        [row.student_id, row.invoice_id]
      );
    }
  }
}
// Har 5 minute baad auto-check
setInterval(() => { runAutoLockCheck().catch(console.error); }, 5 * 60 * 1000);

// POST: Create single- or multi-course invoice with previous_balance
app.post('/api/admin/invoices', async (req, res) => {
  const {
    student_id,
    course_title,
    billing_type = 'monthly',
    currency = 'USD',
    course_fee,
    previous_balance = 0,
    discount = 0,
    due_date,
    due_time = '23:59:59',
    items, // [{ course_title: 'Math', amount: 50 }, { course_title: 'English', amount: 70 }]
  } = req.body;

  const normalizedItems =
    Array.isArray(items) && items.length > 0
      ? items
          .map((item) => ({
            course_title: String(item.course_title || '').trim(),
            amount: Number(item.amount ?? item.course_fee ?? 0),
          }))
          .filter((item) => item.course_title && item.amount >= 0)
      : course_title
      ? [{ course_title: String(course_title).trim(), amount: Number(course_fee || 0) }]
      : [];

  const feeNum = normalizedItems.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const prevBalNum = Number(previous_balance || 0);
  const discNum = Number(discount || 0);
  const totalDue = Math.max(0, feeNum + prevBalNum - discNum);
  const summaryTitle = normalizedItems.map((i) => i.course_title).join(', ');

  if (!student_id || normalizedItems.length === 0 || !due_date || feeNum <= 0) {
    return res.status(400).json({
      message: 'Student, at least one course with fee, and due date are required.',
    });
  }

  try {
    await authQuery(`
      CREATE TABLE IF NOT EXISTS invoice_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        invoice_id INT NOT NULL,
        course_title VARCHAR(255) NOT NULL,
        amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
      )
    `);

    const tempNo = `INV-TMP-${Date.now()}`;
    const result = await authQuery(
      `INSERT INTO invoices
        (invoice_number, student_id, course_title, billing_type, currency, course_fee, previous_balance, discount, total_due, invoice_date, due_date, due_time, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE(), ?, ?, 'Unpaid')`,
      [
        tempNo,
        student_id,
        summaryTitle,
        billing_type,
        currency,
        feeNum,
        prevBalNum,
        discNum,
        totalDue,
        due_date,
        due_time,
      ]
    );

    const invNo = generateInvoiceNumber(result.insertId);
    await authQuery('UPDATE invoices SET invoice_number = ? WHERE id = ?', [
      invNo,
      result.insertId,
    ]);

    for (const item of normalizedItems) {
      await authQuery(
        'INSERT INTO invoice_items (invoice_id, course_title, amount) VALUES (?, ?, ?)',
        [result.insertId, item.course_title, item.amount]
      );
    }

    const whatsapp = await notify.autoSend("invoice", result.insertId, req);

    res.status(201).json({
      message: 'Invoice created!',
      whatsapp,
      invoice_number: invNo,
      id: result.insertId,
      items: normalizedItems,
    });
  } catch (err) {
    console.error('Create invoice error:', err);
    res.status(500).json({
      message: err.sqlMessage || err.message || 'Failed to create invoice.',
    });
  }
});

// GET: Load all invoices with their line items
app.get('/api/admin/invoices', async (req, res) => {
  try {
    try {
      await runAutoLockCheck();
    } catch (lockErr) {
      console.error('Auto-lock check skipped:', lockErr.message);
    }

    const rows = await authQuery(`
      SELECT
        i.*,
        u.name AS student_name,
        COALESCE(u.student_id, CONCAT('STU-00', u.id)) AS student_code,
        u.email AS student_email,
        u.country,
        COALESCE(NULLIF(u.whatsapp, ''), u.phone) AS student_phone
      FROM invoices i
      JOIN users u ON u.id = i.student_id
      ORDER BY i.created_at DESC
    `);

    let itemsByInvoice = {};
    try {
      const allItems = await authQuery('SELECT * FROM invoice_items ORDER BY id ASC');
      for (const item of allItems) {
        if (!itemsByInvoice[item.invoice_id]) {
          itemsByInvoice[item.invoice_id] = [];
        }
        itemsByInvoice[item.invoice_id].push(item);
      }
    } catch (itemsErr) {
      console.error('invoice_items fetch skipped:', itemsErr.message);
    }

    const result = rows.map((inv) => ({
      ...inv,
      items:
        itemsByInvoice[inv.id] && itemsByInvoice[inv.id].length > 0
          ? itemsByInvoice[inv.id]
          : [{ course_title: inv.course_title, amount: inv.course_fee }],
    }));

    res.json(result);
  } catch (err) {
    console.error('Get invoices error:', err);
    res.status(500).json({
      message: err.sqlMessage || err.message || 'Failed to load invoices.',
    });
  }
});
// ===== 3. VERIFY / REJECT INVOICE PAYMENT (ADMIN) =====
app.put('/api/admin/invoices/:id/verify', async (req, res) => {
  const { status, rejection_reason = '' } = req.body; // 'Paid' | 'Rejected'
  const invoiceId = req.params.id;
  const adminId = req.user?.id || null;

  if (!['Paid', 'Rejected'].includes(status)) {
    return res.status(400).json({ message: 'Invalid status.' });
  }

  try {
    const rows = await authQuery('SELECT * FROM invoices WHERE id = ?', [invoiceId]);
    if (!rows.length) return res.status(404).json({ message: 'Invoice not found.' });
    const inv = rows[0];

    // Prevent duplicate approvals
    if (inv.status === 'Paid') {
      return res.status(409).json({ message: 'This invoice is already verified and Paid.' });
    }

    // Get student name & email once for both Paid and Rejected emails
    const studentRows = await authQuery(
      `SELECT name, email FROM users WHERE id = ? LIMIT 1`,
      [inv.student_id]
    );

    if (status === 'Paid') {
      const receiptNo = generateReceiptNumber(inv.id);
      await authQuery(
        `UPDATE invoices SET status='Paid', receipt_number=?, verified_by=?, verified_at=NOW(), rejection_reason=NULL WHERE id=?`,
        [receiptNo, adminId, invoiceId]
      );
      // Automatically unlock student if no other overdue unpaid invoices remain
      const remaining = await authQuery(
        `SELECT id FROM invoices WHERE student_id = ? AND status = 'Overdue'`,
        [inv.student_id]
      );
      if (!remaining.length) {
        await authQuery(
          `UPDATE users SET lms_locked = 0, lms_lock_reason = NULL, lms_locked_at = NULL WHERE id = ?`,
          [inv.student_id]
        );
      }
      await authQuery(
        `INSERT INTO finance_audit_logs (student_id, invoice_id, actor_id, action, reason) VALUES (?, ?, ?, 'PAYMENT_APPROVED', ?)`,
        [inv.student_id, inv.id, adminId, `Receipt ${receiptNo} generated; LMS unlocked`]
      );

      // Send Payment Approved Email
      if (studentRows.length) {
        sendInvoiceEmail({
          to: studentRows[0].email,
          studentName: studentRows[0].name,
          invoiceNumber: inv.invoice_number,
          courseTitle: inv.course_title,
          totalDue: inv.total_due,
          currency: inv.currency,
          dueDate: inv.due_date,
          status: 'Paid',
          receiptNumber: receiptNo,
        }).catch((e) => console.error('Paid invoice email error:', e.message));
      }

      return res.json({ message: 'Payment verified, receipt generated, and LMS access restored!', receipt_number: receiptNo });
    } else {
      await authQuery(
        `UPDATE invoices SET status='Rejected', rejection_reason=?, verified_by=?, verified_at=NOW() WHERE id=?`,
        [rejection_reason, adminId, invoiceId]
      );
      await authQuery(
        `INSERT INTO finance_audit_logs (student_id, invoice_id, actor_id, action, reason) VALUES (?, ?, ?, 'PAYMENT_REJECTED', ?)`,
        [inv.student_id, inv.id, adminId, rejection_reason]
      );

      // Send Payment Rejected Email
      if (studentRows.length) {
        sendInvoiceEmail({
          to: studentRows[0].email,
          studentName: studentRows[0].name,
          invoiceNumber: inv.invoice_number,
          courseTitle: inv.course_title,
          totalDue: inv.total_due,
          currency: inv.currency,
          dueDate: inv.due_date,
          status: 'Rejected',
          rejectionReason: rejection_reason,
        }).catch((e) => console.error('Rejected invoice email error:', e.message));
      }

      return res.json({ message: 'Payment rejected.' });
    }
  } catch (err) {
    res.status(500).json({ message: 'Verification failed.' });
  }
});

// ===== 4. MANUAL LOCK / UNLOCK & EXTEND DUE DATE =====
app.put('/api/admin/students/:id/lock', async (req, res) => {
  const { locked, reason = '' } = req.body;
  const adminId = req.user?.id || null;
  try {
    await authQuery(
      `UPDATE users SET lms_locked = ?, lms_lock_reason = ?, lms_locked_at = IF(?, NOW(), NULL) WHERE id = ?`,
      [locked ? 1 : 0, locked ? reason : null, locked ? 1 : 0, req.params.id]
    );
    await authQuery(
      `INSERT INTO finance_audit_logs (student_id, actor_id, action, reason) VALUES (?, ?, ?, ?)`,
      [req.params.id, adminId, locked ? 'MANUAL_LOCK' : 'MANUAL_UNLOCK', reason]
    );
    res.json({ message: locked ? 'Student LMS locked.' : 'Student LMS unlocked.' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update lock state.' });
  }
});

app.put('/api/admin/invoices/:id/extend-due', async (req, res) => {
  const { due_date, reason = '' } = req.body;
  const adminId = req.user?.id || null;
  try {
    await authQuery(
      `UPDATE invoices SET due_date = ?, status = IF(status='Overdue', 'Unpaid', status) WHERE id = ?`,
      [due_date, req.params.id]
    );
    await authQuery(
      `INSERT INTO finance_audit_logs (invoice_id, actor_id, action, reason) VALUES (?, ?, 'EXTEND_DUE_DATE', ?)`,
      [req.params.id, adminId, `Extended to ${due_date}. ${reason}`]
    );
    res.json({ message: 'Due date extended.' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to extend due date.' });
  }
});

// ===== 5. FINANCE SETTINGS (AUTO-LOCK & REMINDERS) =====
app.get('/api/admin/finance-settings', async (req, res) => {
  const rows = await authQuery('SELECT * FROM finance_settings WHERE id = 1');
  res.json(rows[0] || {});
});
app.put('/api/admin/finance-settings', async (req, res) => {
  const { auto_lock_enabled, institute_timezone, default_due_time, reminder_days_before } = req.body;
  await authQuery(
    `UPDATE finance_settings SET auto_lock_enabled=?, institute_timezone=?, default_due_time=?, reminder_days_before=? WHERE id=1`,
    [auto_lock_enabled ? 1 : 0, institute_timezone || 'Asia/Karachi', default_due_time || '23:59:59', reminder_days_before || '7,3,1']
  );
  res.json({ message: 'Finance settings saved.' });
});

// ===== 6. STAFF PAYROLL =====
// GET — All Staff Payroll Records
app.get('/api/admin/payroll', async (req, res) => {
  try {
    const rows = await authQuery(
      `SELECT * FROM staff_payroll ORDER BY salary_month DESC, id DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error('Get payroll error:', err);
    res.status(500).json({ message: err.sqlMessage || err.message || 'Failed to load payroll records.' });
  }
});

// POST — Record Teacher Salary (without inserting into generated net_salary column)
app.post('/api/admin/payroll', async (req, res) => {
  try {
    const {
      employee_id = null,
      staff_name,
      role_title = 'Instructor',
      salary_month,
      currency = 'PKR',
      base_salary,
      bonus = 0,
      deductions = 0,
      payment_date = null,
      status = 'Pending',
    } = req.body;

    if (!staff_name || !salary_month || base_salary === undefined || base_salary === '') {
      return res.status(400).json({ message: 'Staff name, salary month, and base salary are required.' });
    }

    const result = await authQuery(
      `INSERT INTO staff_payroll
        (employee_id, staff_name, role_title, salary_month, currency, base_salary, bonus, deductions, payment_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        employee_id ? Number(employee_id) : null,
        String(staff_name).trim(),
        String(role_title || 'Instructor'),
        String(salary_month),
        String(currency || 'PKR'),
        Number(base_salary),
        Number(bonus || 0),
        Number(deductions || 0),
        status === 'Paid' ? (payment_date || new Date().toISOString().slice(0, 10)) : null,
        ['Paid', 'Pending'].includes(status) ? status : 'Pending',
      ]
    );

    const whatsapp = await notify.autoSend("payroll", result.insertId, req);

    res.status(201).json({
      message: 'Salary record saved successfully!',
      whatsapp,
      id: result.insertId,
    });
  } catch (err) {
    console.error('Create payroll error:', err);
    res.status(500).json({ message: err.sqlMessage || err.message || 'Failed to save salary record.' });
  }
});

// ===== 7. EXPENSES =====
app.get('/api/admin/expenses', async (req, res) => {
  const rows = await authQuery('SELECT * FROM expenses ORDER BY payment_date DESC, id DESC');
  res.json(rows);
});
app.post('/api/admin/expenses', async (req, res) => {
  const { category, description, amount, currency = 'PKR', payment_date, payment_method } = req.body;
  await authQuery(
    `INSERT INTO expenses (category, description, amount, currency, payment_date, payment_method, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [category, description || '', amount, currency, payment_date, payment_method, req.user?.id || null]
  );
  res.status(201).json({ message: 'Expense recorded.' });
});

// ===== 8. FINANCIAL REPORT (SEPARATED BY CURRENCY) =====
app.get('/api/admin/financial-report', async (req, res) => {
  const income = await authQuery(`
    SELECT currency,
           SUM(CASE WHEN status = 'Paid' THEN total_due ELSE 0 END) AS collected,
           SUM(CASE WHEN status IN ('Unpaid','Overdue','Pending Verification','Rejected') THEN total_due ELSE 0 END) AS outstanding
    FROM invoices GROUP BY currency
  `);
  const payroll = await authQuery(`
    SELECT currency, SUM(CASE WHEN status = 'Paid' THEN net_salary ELSE 0 END) AS total_payroll
    FROM staff_payroll GROUP BY currency
  `);
  const expenses = await authQuery(`
    SELECT currency, SUM(amount) AS total_expenses
    FROM expenses GROUP BY currency
  `);
  res.json({ income, payroll, expenses });
});
// =========================================================
// STEP 1 UPDATE: STUDENT PAYMENTS & MONTHLY SUMMARY (REVENUE vs EXPENSES)
// =========================================================

// 1. STUDENT — Apne saare invoices aur payment history dekhne ke liye
// 1. STUDENT — Apne saare invoices aur payment history dekhne ke liye (with Student Info & Items)
app.get('/api/student/invoices/:studentId', async (req, res) => {
  const studentId = Number(req.params.studentId);
  if (!Number.isSafeInteger(studentId) || studentId <= 0) {
    return res.status(400).json({ message: 'Invalid student ID.' });
  }

  try {
    const rows = await authQuery(
      `SELECT
         i.*,
         u.name AS student_name,
         COALESCE(NULLIF(u.student_id, ''), CONCAT('STU-00', u.id)) AS student_code,
         u.email AS student_email,
         u.country
       FROM invoices i
       JOIN users u ON u.id = i.student_id
       WHERE i.student_id = ?
       ORDER BY i.created_at DESC`,
      [studentId]
    );

    let itemsByInvoice = {};
    try {
      const allItems = await authQuery(
        `SELECT ii.*
         FROM invoice_items ii
         JOIN invoices i ON i.id = ii.invoice_id
         WHERE i.student_id = ?
         ORDER BY ii.id ASC`,
        [studentId]
      );
      for (const item of allItems) {
        if (!itemsByInvoice[item.invoice_id]) {
          itemsByInvoice[item.invoice_id] = [];
        }
        itemsByInvoice[item.invoice_id].push(item);
      }
    } catch {
      // Ignore if invoice_items table is empty/missing
    }

    const result = rows.map((inv) => ({
      ...inv,
      items:
        itemsByInvoice[inv.id] && itemsByInvoice[inv.id].length > 0
          ? itemsByInvoice[inv.id]
          : [{ course_title: inv.course_title, amount: inv.course_fee }],
    }));

    res.json(result);
  } catch (err) {
    console.error('Student invoices error:', err);
    res.status(500).json({ message: 'Failed to load payment records.' });
  }
});

// 2. ADMIN — Monthly Summary (Student Revenue vs Teacher Salaries & Expenses)
app.get('/api/admin/monthly-summary', async (req, res) => {
  try {
    const month = String(req.query.month || new Date().toISOString().slice(0, 7));

    // Student Revenue (Approved / Paid invoices of that month)
    const paidInvoices = await authQuery(
      `SELECT i.id, i.invoice_number, i.student_id, u.name AS student_name,
              i.course_title, i.currency, i.total_due, i.invoice_date, i.due_date, i.status
       FROM invoices i
       JOIN users u ON u.id = i.student_id
       WHERE i.status = 'Paid'
         AND DATE_FORMAT(COALESCE(i.invoice_date, i.due_date, i.created_at), '%Y-%m') = ?
       ORDER BY i.created_at DESC`,
      [month]
    );

    // Teacher Salaries (from existing staff_payroll table)
    const salaries = await authQuery(
      `SELECT * FROM staff_payroll
       WHERE salary_month = ?
       ORDER BY id DESC`,
      [month]
    );

    // Other Expenses (from existing expenses table)
    const otherExpenses = await authQuery(
      `SELECT * FROM expenses
       WHERE DATE_FORMAT(payment_date, '%Y-%m') = ?
       ORDER BY payment_date DESC, id DESC`,
      [month]
    );

    // Group totals by currency (so USD & PKR don't mix)
    const revenueByCurrency = {};
    for (const inv of paidInvoices) {
      const cur = inv.currency || 'USD';
      revenueByCurrency[cur] = (revenueByCurrency[cur] || 0) + Number(inv.total_due || 0);
    }

    const expensesByCurrency = {};
    for (const sal of salaries) {
      if (sal.status === 'Paid') {
        const cur = sal.currency || 'PKR';
        expensesByCurrency[cur] = (expensesByCurrency[cur] || 0) + Number(sal.net_salary || 0);
      }
    }
    for (const exp of otherExpenses) {
      const cur = exp.currency || 'PKR';
      expensesByCurrency[cur] = (expensesByCurrency[cur] || 0) + Number(exp.amount || 0);
    }

    res.json({
      month,
      paidInvoices,
      salaries,
      otherExpenses,
      revenueByCurrency,
      expensesByCurrency,
      counts: {
        paidInvoicesCount: paidInvoices.length,
        totalSalariesCount: salaries.length,
        paidSalariesCount: salaries.filter((s) => s.status === 'Paid').length,
        otherExpensesCount: otherExpenses.length,
      },
    });
  } catch (err) {
    console.error('Monthly summary error:', err);
    res.status(500).json({ message: 'Failed to load monthly summary.' });
  }
});

// 3. ADMIN — Mark a Staff Payroll / Teacher Salary as Paid or Pending
app.put('/api/admin/payroll/:id/status', async (req, res) => {
  const { status } = req.body;
  if (!['Paid', 'Pending'].includes(status)) {
    return res.status(400).json({ message: 'Invalid status.' });
  }
  try {
    const payDate = status === 'Paid' ? new Date().toISOString().slice(0, 10) : null;
    await authQuery(
      `UPDATE staff_payroll SET status = ?, payment_date = ? WHERE id = ?`,
      [status, payDate, req.params.id]
    );
    res.json({ message: `Salary marked as ${status}.` });
  } catch (err) {
    console.error('Update payroll status error:', err);
    res.status(500).json({ message: 'Failed to update salary status.' });
  }
});

// =========================================================
// COURSE REGISTRATION -> AUTO INVOICE -> UPLOAD RECEIPT FLOW
// =========================================================

// 1. STUDENT — Course Register karein (Without immediate payment) + Auto Invoice Generate
app.post('/api/student/register-batch', async (req, res) => {
  try {
    const { student_id, course_batch_id } = req.body;
    const studentId = Number(student_id);
    const batchId = Number(course_batch_id);

    if (!studentId || !batchId) {
      return res.status(400).json({ message: 'Please select a class timing.' });
    }

    // Batch aur course ki details nikalen
    const batches = await authQuery(
      `SELECT cb.id, cb.course_id, c.title AS course_title, c.fee AS course_fee
       FROM course_batches cb
       JOIN courses c ON c.id = cb.course_id
       WHERE cb.id = ?`,
      [batchId]
    );
    if (!batches.length) {
      return res.status(404).json({ message: 'Selected class timing not found.' });
    }
    const batch = batches[0];

    // Check karein ke pehle se enrolled to nahi hai
    const existing = await authQuery(
      `SELECT id, status FROM course_enrollments WHERE student_id = ? AND course_batch_id = ?`,
      [studentId, batchId]
    );
    if (existing.length > 0 && existing[0].status !== 'Rejected') {
      return res.status(400).json({
        message: 'You have already registered for this course. Please check My Payments.',
      });
    }

    // 1. Enrollment save karein status = 'Pending Payment'
    let enrollmentId;
    if (existing.length > 0) {
      await authQuery(
        `UPDATE course_enrollments SET status = 'Pending Payment' WHERE id = ?`,
        [existing[0].id]
      );
      enrollmentId = existing[0].id;
    } else {
      const enrResult = await authQuery(
        `INSERT INTO course_enrollments (student_id, course_batch_id, status)
         VALUES (?, ?, 'Pending Payment')`,
        [studentId, batchId]
      );
      enrollmentId = enrResult.insertId;
    }

    // 2. Auto-generate Unpaid Invoice (Due date = +7 days)
    const fee = Number(batch.course_fee || 0);
    const invoiceNumber = `INV-${Date.now().toString().slice(-6)}-${studentId}`;
    const today = new Date().toISOString().slice(0, 10);
    const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const invResult = await authQuery(
      `INSERT INTO invoices
        (invoice_number, student_id, course_title, currency, course_fee, previous_balance, discount, total_due, invoice_date, due_date, status)
       VALUES (?, ?, ?, 'USD', ?, 0, 0, ?, ?, ?, 'Unpaid')`,
      [invoiceNumber, studentId, batch.course_title, fee, fee, today, dueDate]
    );

    // invoice_items table mein entry (agar mojood hai)
    try {
      await authQuery(
        `INSERT INTO invoice_items (invoice_id, course_title, amount) VALUES (?, ?, ?)`,
        [invResult.insertId, batch.course_title, fee]
      );
    } catch {
      // Ignore if invoice_items table doesn't exist
    }
    const studentRows = await authQuery(
      `SELECT name, email FROM users WHERE id = ? LIMIT 1`,
      [studentId]
    );
    if (studentRows.length) {
      sendInvoiceEmail({
        to: studentRows[0].email,
        studentName: studentRows[0].name,
        invoiceNumber,
        courseTitle: batch.course_title,
        totalDue: fee,
        currency: "USD",
        dueDate,
        status: "Unpaid",
      }).catch((e) => console.error("Registration invoice email error:", e.message));
    }
    await notify.autoSend("invoice", invResult.insertId, req);

    res.status(201).json({
      message: `Registered for ${batch.course_title}! Invoice ${invoiceNumber} has been generated. Please upload your payment receipt in My Payments.`,
      enrollment_id: enrollmentId,
      invoice_id: invResult.insertId,
      invoice_number: invoiceNumber,
    });
  } catch (err) {
    console.error('Register batch error:', err);
    res.status(500).json({ message: err.sqlMessage || 'Failed to register for the course.' });
  }
});

// 2. STUDENT — Specific Invoice ke against Payment Receipt Upload karein
app.post('/api/student/invoices/:invoiceId/pay', receiptUpload.single('receipt'), async (req, res) => {
  try {
    const invoiceId = Number(req.params.invoiceId);
    const { payment_method, transaction_id } = req.body;

    if (!invoiceId || !payment_method || !transaction_id || !req.file) {
      return res.status(400).json({
        message: 'Payment method, transaction ID, and receipt file are required.',
      });
    }

    const base64Proof = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    const cleanTxnId = String(transaction_id).trim();

    const owned = await authQuery(
      "SELECT status FROM invoices WHERE id = ? AND student_id = ? LIMIT 1",
      [invoiceId, req.user.id]
    );
    if (!owned.length) {
      return res.status(403).json({ message: "Ye invoice aap ki nahi hai." });
    }
    if (owned[0].status === "Paid") {
      return res.status(409).json({ message: "Ye invoice pehle hi Paid hai." });
    }

    // 1. Invoice update karein
    await authQuery(
      `UPDATE invoices
       SET status = 'Pending Verification',
           payment_method = ?,
           transaction_id = ?,
           payment_proof = ?,
           rejection_reason = NULL
       WHERE id = ?`,
      [payment_method, cleanTxnId, base64Proof, invoiceId]
    );

    // 2. Invoice se student_id aur course_title nikal kar course_enrollments bhi update karein
    const invRows = await authQuery(
      `SELECT student_id, course_title FROM invoices WHERE id = ? LIMIT 1`,
      [invoiceId]
    );

    if (invRows.length > 0) {
      const { student_id, course_title } = invRows[0];

      await authQuery(
        `UPDATE course_enrollments ce
         JOIN course_batches cb ON cb.id = ce.course_batch_id
         JOIN courses c ON c.id = cb.course_id
         SET ce.status = 'Pending Payment Verification',
             ce.payment_method = ?,
             ce.transaction_id = ?,
             ce.payment_proof = ?,
             ce.rejection_reason = NULL
         WHERE ce.student_id = ?
           AND ce.status IN ('Pending Payment', 'Rejected')
           AND (c.title = ? OR ? LIKE CONCAT('%', c.title, '%'))`,
        [payment_method, cleanTxnId, base64Proof, student_id, course_title, course_title]
      );
    }

    res.json({
      message: 'Payment receipt submitted successfully! Waiting for admin verification.',
    });
  } catch (err) {
    console.error('Invoice payment upload error:', err);
    res.status(500).json({ message: err.sqlMessage || 'Failed to upload payment receipt.' });
  }
});

Object.assign(ctx, { generateInvoiceNumber, generateReceiptNumber, runAutoLockCheck });
};
