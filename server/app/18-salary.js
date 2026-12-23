module.exports = (ctx) => {
const { app, authQuery, authenticateToken, authorizeRoles, mailTransport, notify } = ctx;

function calculateNetSalary({ assignedStudents, ratePerStudent, bonus = 0, advanceDeduction = 0, fine = 0 }) {
  const students = Math.max(0, Number(assignedStudents || 0));
  const rate = Math.max(0, Number(ratePerStudent || 0));
  const gross = students * rate;
  const net = gross + Number(bonus || 0) - Number(advanceDeduction || 0) - Number(fine || 0);
  return {
    grossSalary: Number(gross.toFixed(2)),
    netSalary: Number(net.toFixed(2)),
  };
}

function buildSalarySlipPdfBuffer(slip) {
  return new Promise((resolve, reject) => {
    (async () => {
      try {
        const pdfkitModule = await import("pdfkit");
        const PDFDocument = pdfkitModule.default || pdfkitModule;

        const doc = new PDFDocument({ size: "A4", margin: 42 });
        const chunks = [];
        doc.on("data", (c) => chunks.push(c));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);

        const navy = "#0b2545";
        const orange = "#f97316";
        const border = "#d1d5db";
        const textDark = "#111827";
        const left = 42;
        const pageWidth = doc.page.width - 84;
        const cur = slip.currency || "PKR";
        const fmt = (v) => `${cur} ${Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

        // Header
        let y = 42;
        doc.fillColor(navy).font("Helvetica-Bold").fontSize(20).text("CAMPUS 95", left, y);
        doc.fillColor(orange).font("Helvetica").fontSize(9.5).text("Online Education & Learning", left, y + 23);
        y += 42;
        doc.moveTo(left, y).lineTo(left + pageWidth, y).lineWidth(1.5).strokeColor(orange).stroke();

        // Title Banner
        y += 14;
        doc.roundedRect(left, y, pageWidth, 32, 4).fill(navy);
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(13).text("TEACHER SALARY SLIP", left, y + 10, {
          width: pageWidth,
          align: "center",
        });

        // Meta Info
        y += 48;
        const meta = [
          ["Salary Slip No:", slip.slip_number],
          ["Salary Month:", slip.month_label || slip.salary_month],
          ["Teacher Name:", slip.teacher_name || "Teacher"],
          ["Teacher ID:", slip.teacher_code || `TCH-${slip.teacher_id}`],
          ["Status:", slip.status || "Pending"],
        ];
        for (const [k, v] of meta) {
          doc.fillColor(navy).font("Helvetica-Bold").fontSize(11).text(k, left, y);
          doc.fillColor(textDark).font("Helvetica").fontSize(11).text(String(v), left + 165, y);
          y += 22;
        }

        // Table
        y += 12;
        const amtColW = 160;
        const descColW = pageWidth - amtColW;
        doc.rect(left, y, pageWidth, 28).fill(navy);
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(11).text("Description", left + 12, y + 8);
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(11).text(`Amount (${cur})`, left + descColW, y + 8, {
          width: amtColW - 12,
          align: "right",
        });
        y += 28;

        const rows = [
          ["Assigned Students", String(slip.assigned_students)],
          ["Rate per Student", fmt(slip.rate_per_student)],
          ["Gross Salary", fmt(slip.gross_salary)],
          ["Bonus", fmt(slip.bonus)],
          ["Advance Deduction", fmt(slip.advance_deduction)],
          ["Fine", fmt(slip.fine)],
        ];
        for (const [label, val] of rows) {
          doc.rect(left, y, descColW, 26).lineWidth(0.7).strokeColor(border).stroke();
          doc.rect(left + descColW, y, amtColW, 26).lineWidth(0.7).strokeColor(border).stroke();
          doc.fillColor(textDark).font("Helvetica").fontSize(10.5).text(label, left + 12, y + 8);
          doc.fillColor(textDark).font("Helvetica").fontSize(10.5).text(val, left + descColW, y + 8, {
            width: amtColW - 12,
            align: "right",
          });
          y += 26;
        }

        // Net Salary Row
        doc.rect(left, y, pageWidth, 32).fill(navy);
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(12).text("Net Salary", left + 12, y + 9);
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(12).text(fmt(slip.net_salary), left + descColW, y + 9, {
          width: amtColW - 12,
          align: "right",
        });

        // Footer
        y += 58;
        doc.moveTo(left, y).lineTo(left + pageWidth, y).lineWidth(1.5).strokeColor(orange).stroke();
        doc.fillColor(navy).font("Helvetica-Oblique").fontSize(10.5).text(
          "Thank you for being a part of Campus 95.",
          left,
          y + 14,
          { width: pageWidth, align: "center" }
        );

        doc.end();
      } catch (err) {
        reject(err);
      }
    })();
  });
}

async function sendSalarySlipEmail({ slip, toEmail, isPaid = false }) {
  if (!toEmail || !process.env.SMTP_USER || typeof mailTransport === "undefined") return;
  const pdfBuffer = await buildSalarySlipPdfBuffer(slip);
  const subject = isPaid
    ? `Salary Paid — ${slip.slip_number} (${slip.salary_month}) - Campus 95`
    : `Salary Slip Generated — ${slip.slip_number} (${slip.salary_month}) - Campus 95`;

  await mailTransport.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to: toEmail,
    subject,
    html: isPaid
      ? `<p>Dear ${slip.teacher_name},</p><p>Your salary slip <b>${slip.slip_number}</b> for <b>${slip.salary_month}</b> (<b>${slip.currency} ${Number(slip.net_salary).toLocaleString()}</b>) has been marked as <b>Paid</b>.</p>`
      : `<p>Dear ${slip.teacher_name},</p><p>A new salary slip <b>${slip.slip_number}</b> for <b>${slip.salary_month}</b> (Net: <b>${slip.currency} ${Number(slip.net_salary).toLocaleString()}</b>) is now available in your Campus 95 dashboard.</p>`,
    attachments: [{ filename: `${slip.slip_number}.pdf`, content: pdfBuffer, contentType: "application/pdf" }],
  });
}
// Helper: YYYY-MM -> "December 2026"
function formatSalaryMonthLabel(yyyyMm) {
  const [y, m] = String(yyyyMm || "").split("-");
  const date = new Date(Number(y), Number(m || 1) - 1, 1);
  if (Number.isNaN(date.getTime())) return String(yyyyMm || "");
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

// 1. POST /api/admin/salary-slips
app.post("/api/admin/salary-slips", authenticateToken, authorizeRoles("admin"), async (req, res) => {
  try {
    const {
      teacher_id,
      salary_month,
      assigned_students = 0,
      rate_per_student = 0,
      bonus = 0,
      advance_deduction = 0,
      fine = 0,
      currency = "PKR",
      notes = null,
    } = req.body;

    if (!teacher_id || !/^\d{4}-\d{2}$/.test(String(salary_month || ""))) {
      return res.status(400).json({ message: "teacher_id and salary_month (YYYY-MM) are required." });
    }

    const [teacher] = await authQuery(
      "SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1",
      [teacher_id]
    );
    if (!teacher) return res.status(404).json({ message: "Teacher not found." });

    const { grossSalary, netSalary } = calculateNetSalary({
      assignedStudents: assigned_students,
      ratePerStudent: rate_per_student,
      bonus,
      advanceDeduction: advance_deduction,
      fine,
    });

    const year = String(salary_month).slice(0, 4);
    const seq = String(Math.floor(1000 + Math.random() * 9000));
    const slipNumber = `SAL-${year}-${seq}`;

    const result = await authQuery(
      `INSERT INTO teacher_salary_slips (
        slip_number, teacher_id, salary_month, assigned_students, rate_per_student,
        gross_salary, bonus, advance_deduction, fine, net_salary, currency,
        status, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?)`,
      [
        slipNumber,
        teacher.id,
        salary_month,
        Number(assigned_students || 0),
        Number(rate_per_student || 0),
        grossSalary,
        Number(bonus || 0),
        Number(advance_deduction || 0),
        Number(fine || 0),
        netSalary,
        currency || "PKR",
        notes,
        req.user.id,
      ]
    );

    const slip = {
      id: result.insertId,
      slip_number: slipNumber,
      teacher_id: teacher.id,
      teacher_name: teacher.name,
      teacher_code: `TCH-${String(teacher.id).padStart(5, "0")}`,
      salary_month,
      month_label: formatSalaryMonthLabel(salary_month),
      assigned_students: Number(assigned_students || 0),
      rate_per_student: Number(rate_per_student || 0),
      gross_salary: grossSalary,
      bonus: Number(bonus || 0),
      advance_deduction: Number(advance_deduction || 0),
      fine: Number(fine || 0),
      net_salary: netSalary,
      currency: currency || "PKR",
      status: "Pending",
      notes,
    };

    sendSalarySlipEmail({ slip, toEmail: teacher.email, isPaid: false }).catch((e) =>
      console.error("Salary slip email failed:", e.message)
    );

    const whatsapp = await notify.autoSend("salary", slip.id, req);

    return res.status(201).json({ message: "Salary slip generated.", slip, whatsapp });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Salary slip already exists for this teacher and month." });
    }
    console.error("Create salary slip error:", err);
    return res.status(500).json({ message: "Failed to generate salary slip." });
  }
});

// 2. GET /api/admin/salary-slips
app.get("/api/admin/salary-slips", authenticateToken, authorizeRoles("admin"), async (req, res) => {
  try {
    const { month, status, teacherId } = req.query;
    const where = [];
    const params = [];

    if (month) { where.push("s.salary_month = ?"); params.push(month); }
    if (status) { where.push("s.status = ?"); params.push(status); }
    if (teacherId) { where.push("s.teacher_id = ?"); params.push(teacherId); }

    const sql = `
      SELECT s.*, u.name AS teacher_name, u.email AS teacher_email
      FROM teacher_salary_slips s
      JOIN users u ON u.id = s.teacher_id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY s.created_at DESC
    `;
    const rows = await authQuery(sql, params);
    return res.json({ slips: rows });
  } catch (err) {
    console.error("List salary slips error:", err);
    return res.status(500).json({ message: "Failed to load salary slips." });
  }
});

// 3. PATCH /api/admin/salary-slips/:id/pay
app.patch("/api/admin/salary-slips/:id/pay", authenticateToken, authorizeRoles("admin"), async (req, res) => {
  try {
    const { id } = req.params;
    const { payment_method = "Bank Transfer", transaction_ref = "" } = req.body;

    const [slip] = await authQuery(
      `SELECT s.*, u.name AS teacher_name, u.email AS teacher_email
       FROM teacher_salary_slips s
       JOIN users u ON u.id = s.teacher_id
       WHERE s.id = ? LIMIT 1`,
      [id]
    );
    if (!slip) return res.status(404).json({ message: "Salary slip not found." });

    await authQuery(
      `UPDATE teacher_salary_slips
       SET status = 'Paid', payment_method = ?, transaction_ref = ?, paid_at = NOW()
       WHERE id = ?`,
      [payment_method, transaction_ref, id]
    );

    const updated = {
      ...slip,
      status: "Paid",
      payment_method,
      transaction_ref,
      paid_at: new Date().toISOString(),
      teacher_code: `TCH-${String(slip.teacher_id).padStart(5, "0")}`,
      month_label: formatSalaryMonthLabel(slip.salary_month),
    };

    sendSalarySlipEmail({ slip: updated, toEmail: slip.teacher_email, isPaid: true }).catch((e) =>
      console.error("Paid email failed:", e.message)
    );

    return res.json({ message: "Salary marked as Paid.", slip: updated });
  } catch (err) {
    console.error("Pay salary slip error:", err);
    return res.status(500).json({ message: "Failed to update salary payment." });
  }
});

Object.assign(ctx, { buildSalarySlipPdfBuffer, formatSalaryMonthLabel, sendSalarySlipEmail });
};
