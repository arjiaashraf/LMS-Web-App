/* =====================================================
   CAMPUS 95 — SCHEDULED JOBS
   exams    : time khatam hone wale exam attempts submit
   locks    : overdue fee lock
   reminders: fee + class reminder (WhatsApp)
   emails   : fee + class reminder (email)
   Messages tab tak band hain jab tak env mein on na karein.
   ===================================================== */

const crypto = require("crypto");
const { normalizePhone } = require("./notify");
const ensureSchema = require("./schema");

let deps = null;

const query = (sql, params) => deps.authQuery(sql, params);
const on = (name) => String(process.env[name] || "").toLowerCase() === "true";

async function sendTemplate(phone, template, values) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN || process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const response = await fetch(
    `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v21.0"}/${phoneId}/messages`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: phone,
        type: "template",
        template: {
          name: template,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en_US" },
          components: [{ type: "body", parameters: values.map((v) => ({ type: "text", text: String(v) })) }],
        },
      }),
    }
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || "WhatsApp API error");
  return data?.messages?.[0]?.id || null;
}

const whatsappReady = () =>
  Boolean((process.env.WHATSAPP_ACCESS_TOKEN || process.env.WHATSAPP_TOKEN) &&
    process.env.WHATSAPP_PHONE_NUMBER_ID);

// Pehle log mein jagah lete hain taake ek message do dafa na jaye.
async function sendOnce({ kind, ref, userId, phone, template, values }) {
  if (!phone) return 0;
  const claim = await query("INSERT IGNORE INTO reminder_log (kind, ref) VALUES (?, ?)", [kind, ref]);
  if (!claim.affectedRows) return 0;

  let wamid = null;
  let failure = null;
  try {
    wamid = await sendTemplate(phone, template, values);
  } catch (error) {
    failure = error.message;
    await query("DELETE FROM reminder_log WHERE kind = ? AND ref = ?", [kind, ref]);
  }
  await query(
    `INSERT INTO whatsapp_logs
       (student_id, phone, event_type, template_name, message_preview, wamid, status, error_message)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, phone, kind, template, values.join(" | ").slice(0, 250), wamid,
     failure ? "failed" : "sent", failure]
  ).catch((error) => console.error("WhatsApp log error:", error.message));
  return failure ? 0 : 1;
}

async function feeReminders() {
  const template = process.env.WHATSAPP_FEE_REMINDER_TEMPLATE;
  if (!template) return 0;
  const [settings] = await query("SELECT reminder_days_before FROM finance_settings WHERE id = 1");
  const days = String(settings?.reminder_days_before || "3,1")
    .split(",").map(Number).filter((d) => Number.isInteger(d) && d >= 0);
  if (!days.length) return 0;

  const rows = await query(
    `SELECT i.id, i.student_id, i.invoice_number, i.total_due, i.currency,
            DATE_FORMAT(i.due_date, '%d %b %Y') AS due_text,
            DATEDIFF(i.due_date, CURDATE()) AS days_left,
            u.name, u.country, COALESCE(NULLIF(u.whatsapp, ''), u.phone) AS phone
     FROM invoices i JOIN users u ON u.id = i.student_id
     WHERE i.status IN ('Unpaid', 'Rejected') AND DATEDIFF(i.due_date, CURDATE()) IN (?)`,
    [days]
  );

  let sent = 0;
  for (const row of rows) {
    sent += await sendOnce({
      kind: "FEE_REMINDER",
      ref: `${row.id}:${row.days_left}`,
      userId: row.student_id,
      phone: normalizePhone(row.phone, row.country),
      template,
      values: [row.name, row.invoice_number, `${row.currency} ${Number(row.total_due)}`, row.due_text],
    });
  }
  return sent;
}

// Class ka waqt student ke apne timezone mein
function classTime(date, time, zone) {
  const at = new Date(`${date}T${String(time).slice(0, 8)}+05:00`);
  const format = (timeZone) =>
    new Intl.DateTimeFormat("en-US", {
      weekday: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short", timeZone,
    }).format(at);
  try {
    return format(zone || "Asia/Karachi");
  } catch {
    return format("Asia/Karachi");
  }
}

async function classReminders() {
  const template = process.env.WHATSAPP_CLASS_REMINDER_TEMPLATE;
  if (!template) return 0;
  const rows = await query(
    `SELECT cs.id, DATE_FORMAT(cs.session_date, '%Y-%m-%d') AS day, cs.start_time,
            cs.meeting_link, c.title, u.id AS student_id, u.name, u.country, u.timezone,
            COALESCE(NULLIF(u.whatsapp, ''), u.phone) AS phone
     FROM class_schedules cs
     JOIN courses c ON c.id = cs.course_id
     JOIN class_schedule_students css ON css.class_schedule_id = cs.id
     JOIN users u ON u.id = css.student_id
     WHERE cs.status = 'Scheduled' AND COALESCE(u.lms_locked, 0) = 0
       AND TIMESTAMP(cs.session_date, cs.start_time)
           BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 70 MINUTE)`
  );

  let sent = 0;
  for (const row of rows) {
    sent += await sendOnce({
      kind: "CLASS_REMINDER",
      ref: `${row.id}:${row.student_id}:${row.day} ${row.start_time}`,
      userId: row.student_id,
      phone: normalizePhone(row.phone, row.country),
      template,
      values: [row.name, row.title, classTime(row.day, row.start_time, row.timezone),
               row.meeting_link || "Student portal"],
    });
  }
  return sent;
}

// Email reminders: API ya template ki zaroorat nahi
async function sendEmailOnce(kind, ref, to, subject, body) {
  const claim = await query("INSERT IGNORE INTO reminder_log (kind, ref) VALUES (?, ?)", [kind, ref]);
  if (!claim.affectedRows) return 0;
  try {
    await deps.mailTransport.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER, to, subject, text: body,
    });
    return 1;
  } catch (error) {
    console.error("Reminder email error:", error.message);
    await query("DELETE FROM reminder_log WHERE kind = ? AND ref = ?", [kind, ref]);
    return 0;
  }
}

async function emailReminders() {
  const fees = await query(
    `SELECT i.id, i.invoice_number, i.total_due, i.currency, i.due_date,
            DATEDIFF(i.due_date, CURDATE()) AS days_left, u.name, u.email
     FROM invoices i JOIN users u ON u.id = i.student_id
     WHERE i.status IN ('Unpaid', 'Rejected') AND DATEDIFF(i.due_date, CURDATE()) IN (7, 3, 1)`
  );
  let sent = 0;
  for (const f of fees) {
    sent += await sendEmailOnce("FEE_EMAIL", `${f.id}:${f.days_left}`, f.email, "Campus 95 fee reminder",
      `Dear ${f.name},\n\nThis is a reminder for your fee.\nInvoice ${f.invoice_number}: ${f.currency} ${Number(f.total_due)}\nDue date: ${f.due_date}\n\nCampus 95`);
  }
  const classes = await query(
    `SELECT cs.id, DATE_FORMAT(cs.session_date, '%Y-%m-%d') AS day, cs.start_time, cs.meeting_link, c.title,
            u.id AS student_id, u.name, u.email, u.timezone
     FROM class_schedules cs JOIN courses c ON c.id = cs.course_id
     JOIN class_schedule_students css ON css.class_schedule_id = cs.id
     JOIN users u ON u.id = css.student_id
     WHERE cs.status = 'Scheduled' AND COALESCE(u.lms_locked, 0) = 0
       AND TIMESTAMP(cs.session_date, cs.start_time) BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 70 MINUTE)`
  );
  for (const k of classes) {
    sent += await sendEmailOnce("CLASS_EMAIL", `${k.id}:${k.student_id}:${k.day} ${k.start_time}`, k.email,
      `Class reminder: ${k.title}`,
      `Dear ${k.name}, your ${k.title} class is at ${classTime(k.day, k.start_time, k.timezone)}.\n${k.meeting_link || ""}`);
  }
  return sent;
}

const JOBS = {
  emails: async () => {
    if (!on("REMINDER_EMAILS_ENABLED")) return "off";
    await ensureSchema(query);
    return { sent: await emailReminders() };
  },
  exams: async () => { await deps.processExpiredExams(); return "done"; },
  locks: async () => { await deps.runAutoLockCheck(); return "done"; },
  reminders: async () => {
    if (!on("REMINDERS_ENABLED") || !whatsappReady()) return "off";
    await ensureSchema(query);
    return { fee: await feeReminders(), class: await classReminders() };
  },
};

function secretMatches(header) {
  const secret = process.env.CRON_SECRET || "";
  if (secret.length < 16) return false;
  const a = Buffer.from(String(header || ""));
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const validZone = (zone) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

// Student ka timezone, class reminder ke liye
async function saveTimezone(req, res) {
  const zone = String(req.body?.timezone || "").slice(0, 64);
  if (!zone || !validZone(zone)) return res.status(400).json({ message: "Invalid timezone." });
  try {
    await ensureSchema(query);
    await query("UPDATE users SET timezone = ? WHERE id = ?", [zone, req.user.id]);
    return res.json({ message: "Saved." });
  } catch (error) {
    console.error("Timezone error:", error);
    return res.status(500).json({ message: "Could not save." });
  }
}

function register(app, injected) {
  deps = injected;

  app.get("/api/public/cron/:job", async (req, res) => {
    if (!secretMatches(req.headers.authorization)) return res.status(404).json({ message: "Not found." });
    const names = req.params.job === "all" ? Object.keys(JOBS) : [req.params.job];
    if (!names.every((name) => Object.hasOwn(JOBS, name))) {
      return res.status(404).json({ message: "Unknown job." });
    }
    const results = {};
    for (const name of names) {
      try {
        results[name] = await JOBS[name]();
      } catch (error) {
        console.error(`Job ${name} failed:`, error);
        results[name] = "failed";
      }
    }
    return res.json(results);
  });

  app.put("/api/me/contact", deps.authenticateToken, saveTimezone);

  // Apne server par (Vercel ke ilawa) jobs khud chalte hain
  if (!process.env.VERCEL) {
    setInterval(() => {
      for (const name of ["reminders", "emails"]) {
        JOBS[name]().catch((error) => console.error(`Job ${name} failed:`, error.message));
      }
    }, 10 * 60 * 1000).unref();
  }
}

module.exports = { register };
