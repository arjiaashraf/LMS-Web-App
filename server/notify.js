/* =====================================================
   CAMPUS 95 — INVOICE / SALARY SLIP ON WHATSAPP
   1. Auto send (WhatsApp Cloud API) jab admin generate kare.
   2. Admin ka WhatsApp button: seedha chat + secure PDF link.
   ===================================================== */

const { monthNames } = require("./months");
const jwt = require("jsonwebtoken");

let deps = null;

const LINK_DAYS = 7;
const KINDS = ["invoice", "reminder", "salary", "payroll"];
const linkSecret = () => `${process.env.JWT_SECRET}:pdf-link`;

// 03001234567 -> 923001234567. Bahar ke number country code ke sath likhein.
function normalizePhone(raw, country) {
  let value = String(raw || "").trim();
  const hasPlus = value.startsWith("+");
  value = value.replace(/\D/g, "");
  if (value.startsWith("00")) value = value.slice(2);
  else if (!hasPlus) {
    const pakistani = !country || /pak/i.test(country);
    if (pakistani && /^03\d{9}$/.test(value)) value = `92${value.slice(1)}`;
    else if (pakistani && /^3\d{9}$/.test(value)) value = `92${value}`;
    else if (value.startsWith("0")) return "";
  }
  return value.length >= 10 && value.length <= 15 ? value : "";
}

const money = (currency, amount) =>
  `${currency} ${Number(amount || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

const dateText = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Karachi",
  });
};

async function loadDocument(kind, id) {
  const { authQuery, formatSalaryMonthLabel } = deps;

  if (kind === "invoice" || kind === "reminder") {
    const [row] = await authQuery(
      `SELECT i.*, u.name AS person_name, u.phone, u.whatsapp, u.country,
              COALESCE(NULLIF(u.student_id, ''), CONCAT('STU-00', u.id)) AS student_code
       FROM invoices i JOIN users u ON u.id = i.student_id
       WHERE i.id = ? LIMIT 1`,
      [id]
    );
    if (!row) return null;
    const paid = row.status === "Paid";
    return {
      row,
      userId: row.student_id,
      name: row.person_name,
      phone: normalizePhone(row.whatsapp || row.phone, row.country),
      number: row.invoice_number,
      amount: money(row.currency || "USD", row.total_due),
      period: dateText(row.due_date),
      text: kind === "reminder"
        ? `Dear ${row.person_name},\n\nThis is a reminder that invoice ${row.invoice_number} ` +
          `(${money(row.currency || "USD", row.total_due)}) is due on ${dateText(row.due_date)}. ` +
          `Please submit your fee.\n\nCampus 95`
        : `Dear ${row.person_name},\n\n` +
        `Campus 95 fee invoice ${row.invoice_number}\n` +
        `Course: ${row.course_title}\n` +
        (monthNames(row).length ? `Months: ${monthNames(row).join(", ")}\n` : "") +
        `Amount: ${money(row.currency || "USD", row.total_due)}\n` +
        (paid ? `Status: Paid. Thank you!` : `Due date: ${dateText(row.due_date)}`),
    };
  }

  const table = kind === "salary" ? "teacher_salary_slips" : "staff_payroll";
  const link = kind === "salary" ? "s.teacher_id" : "s.employee_id";
  const [row] = await authQuery(
    `SELECT s.*, u.name AS person_name, u.phone, u.whatsapp, u.country, u.id AS user_id
     FROM ${table} s LEFT JOIN users u ON u.id = ${link}
     WHERE s.id = ? LIMIT 1`,
    [id]
  );
  if (!row) return null;
  const name = row.person_name || row.staff_name || "Teacher";
  const number = row.slip_number || `PAY-${String(row.id).padStart(4, "0")}`;
  const month = formatSalaryMonthLabel(row.salary_month);
  return {
    row,
    userId: row.user_id,
    name,
    phone: normalizePhone(row.whatsapp || row.phone, row.country),
    number,
    amount: money(row.currency || "PKR", row.net_salary),
    period: month,
    text:
      `Dear ${name},\n\n` +
      `Campus 95 salary slip ${number}\n` +
      `Month: ${month}\n` +
      `Net salary: ${money(row.currency || "PKR", row.net_salary)}\n` +
      `Status: ${row.status}`,
  };
}

async function buildPdf(kind, doc) {
  const { row } = doc;
  if (kind === "invoice" || kind === "reminder") {
    return deps.buildInvoicePdfBuffer({
      studentName: doc.name,
      studentCode: row.student_code,
      country: row.country || "-",
      invoiceNumber: row.invoice_number,
      invoiceDate: row.invoice_date,
      courseTitle: row.course_title,
      totalDue: row.total_due,
      previousBalance: row.previous_balance,
      discount: row.discount,
      currency: row.currency || "USD",
      dueDate: dateText(row.due_date),
      status: row.status,
      receiptNumber: row.receipt_number,
      rejectionReason: row.rejection_reason,
      months: monthNames(row),
      monthlyAmount: Number(row.course_fee || 0) / 3,
    });
  }

  // staff_payroll mein student count / rate nahi hota
  const payroll = kind === "payroll";
  return deps.buildSalarySlipPdfBuffer({
    ...row,
    slip_number: doc.number,
    teacher_id: row.teacher_id || row.employee_id || "-",
    teacher_name: doc.name,
    month_label: doc.period,
    assigned_students: payroll ? "-" : row.assigned_students,
    rate_per_student: payroll ? 0 : row.rate_per_student,
    gross_salary: payroll ? row.base_salary : row.gross_salary,
    advance_deduction: payroll ? row.deductions : row.advance_deduction,
    fine: payroll ? 0 : row.fine,
  });
}

function publicPdfLink(kind, id, req) {
  const base = (process.env.PUBLIC_API_URL || `${req.protocol}://${req.get("host")}`)
    .replace(/\/+$/, "");
  const token = jwt.sign({ kind, doc: Number(id) }, linkSecret(), {
    expiresIn: `${LINK_DAYS}d`, algorithm: "HS256",
  });
  return `${base}/api/public/doc/${token}`;
}

async function sharePayload(kind, id, req) {
  const doc = await loadDocument(kind, id);
  if (!doc) return null;
  const pdfUrl = publicPdfLink(kind, id, req);
  // Host hone se pehle localhost ka link student ke phone par nahi khulta.
  const local = /\/\/(localhost|127\.|0\.0\.0\.0|\[::1\]|10\.|192\.168\.)/.test(pdfUrl);
  const message = local ? doc.text : `${doc.text}\n\nPDF (valid for ${LINK_DAYS} days): ${pdfUrl}`;
  return {
    doc,
    name: doc.name,
    phone: doc.phone,
    message,
    pdfUrl,
    waUrl: doc.phone
      ? `https://wa.me/${doc.phone}?text=${encodeURIComponent(message)}`
      : null,
  };
}

/* ---------- WhatsApp Cloud API (PDF file ke sath) ---------- */

async function cloudSend(kind, doc) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN || process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const template = kind === "invoice"
    ? process.env.WHATSAPP_INVOICE_TEMPLATE
    : process.env.WHATSAPP_SALARY_TEMPLATE;

  if (!token || !phoneId || !template) {
    return { sent: false, reason: "WhatsApp API is not set up yet." };
  }
  if (!doc.phone) {
    return { sent: false, reason: "No valid WhatsApp number is saved." };
  }

  const api = `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v21.0"}/${phoneId}`;
  const auth = { Authorization: `Bearer ${token}` };
  const filename = `${doc.number}.pdf`;

  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("type", "application/pdf");
  form.append("file", new Blob([await buildPdf(kind, doc)], { type: "application/pdf" }), filename);

  const upload = await fetch(`${api}/media`, {
    method: "POST", headers: auth, body: form, signal: AbortSignal.timeout(15000),
  });
  const media = await upload.json();
  if (!upload.ok || !media.id) {
    return { sent: false, reason: media?.error?.message || "PDF upload fail hui." };
  }

  const response = await fetch(`${api}/messages`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: doc.phone,
      type: "template",
      template: {
        name: template,
        language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en_US" },
        components: [
          { type: "header", parameters: [{ type: "document", document: { id: media.id, filename } }] },
          { type: "body", parameters: [doc.name, doc.number, doc.amount, doc.period]
              .map((text) => ({ type: "text", text: String(text) })) },
        ],
      },
    }),
  });
  const data = await response.json();
  if (!response.ok) {
    return { sent: false, reason: data?.error?.message || "WhatsApp API error." };
  }
  return { sent: true, wamid: data?.messages?.[0]?.id || null, template };
}

// Kabhi throw nahi karta: invoice/slip ban chuki hoti hai.
async function autoSend(kind, id, req) {
  try {
    const share = await sharePayload(kind, id, req);
    if (!share) return { sent: false, reason: "Record not found." };

    let result;
    try {
      result = await cloudSend(kind, share.doc);
    } catch (error) {
      console.error("WhatsApp send error:", error.message);
      result = { sent: false, reason: "Could not connect to WhatsApp." };
    }

    if (share.phone) {
      await deps.authQuery(
        `INSERT INTO whatsapp_logs
           (student_id, phone, event_type, template_name, message_preview, wamid, status, error_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [share.doc.userId || null, share.phone, kind.toUpperCase(), result.template || "manual",
         `${share.doc.number} ${share.doc.amount}`, result.wamid || null,
         result.sent ? "sent" : "queued", result.sent ? null : result.reason]
      ).catch((error) => console.error("WhatsApp log error:", error.message));
    }

    return { sent: result.sent, reason: result.reason || null, name: share.name,
             phone: share.phone, waUrl: share.waUrl, pdfUrl: share.pdfUrl };
  } catch (error) {
    console.error("WhatsApp prepare error:", error.message);
    return { sent: false, reason: "Could not prepare the WhatsApp message." };
  }
}

function register(app, injected) {
  deps = injected;

  // Admin button (guards: /api/admin sirf admin)
  app.get("/api/admin/whatsapp-share/:kind/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!KINDS.includes(req.params.kind) || !Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid request." });
    }
    try {
      const share = await sharePayload(req.params.kind, id, req);
      if (!share) return res.status(404).json({ message: "Record not found." });
      const { doc, ...payload } = share;
      return res.json(payload);
    } catch (error) {
      console.error("WhatsApp share error:", error);
      return res.status(500).json({ message: "Could not create the WhatsApp link." });
    }
  });

  // Signed, expiring PDF link (login ke baghair)
  app.get("/api/public/doc/:token", async (req, res) => {
    let claim;
    try {
      claim = jwt.verify(req.params.token, linkSecret(), { algorithms: ["HS256"] });
    } catch {
      return res.status(404).send("Link expired or invalid.");
    }
    try {
      const doc = KINDS.includes(claim.kind) && (await loadDocument(claim.kind, claim.doc));
      if (!doc) return res.status(404).send("Document not found.");
      const pdf = await buildPdf(claim.kind, doc);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="${String(doc.number).replace(/[^\w.-]/g, "_")}.pdf"`);
      res.setHeader("Cache-Control", "private, no-store");
      return res.send(pdf);
    } catch (error) {
      console.error("Public PDF error:", error);
      return res.status(500).send("PDF could not be generated.");
    }
  });
}

module.exports = { register, autoSend, normalizePhone };
