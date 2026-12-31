/* =====================================================
   Free trial, study material, certificates, progress,
   timetable, notifications, finance graph, staff.
   Sab routes /api/x/... (login zaroori) ya /api/public/...
   ===================================================== */
const { rateLimit } = require("express-rate-limit");
const ensureSchema = require("./schema");
const { monthNames } = require("./months");
const certificate = require("./certificate");
const registerClasses = require("./classes");
const { normalizePhone, autoSend } = require("./notify");

const TRIAL_DAYS = 3;
const CLASS_MINUTES = 60;
const STATUSES = ["New", "Assigned", "Joined", "Not joined"];

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const isTime = (value) => /^([01]\d|2[0-3]):[0-5]\d(:\d{2})?$/.test(value);
const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const addDays = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();
const todayPk = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const overlaps = (a, b) => Math.abs(minutes(a) - minutes(b)) < CLASS_MINUTES;

function register(app, deps) {
  const { authQuery: query, authenticateToken, mailTransport, bcrypt, crypto,
          generateInvoiceNumber, buildReceiptPdf } = deps;

  const run = (handler) => async (req, res) => {
    try {
      await ensureSchema(query);
      await handler(req, res);
    } catch (error) {
      console.error(`${req.method} ${req.path}:`, error);
      if (!res.headersSent) res.status(500).json({ message: "Server error." });
    }
  };
  const only = (...roles) => [
    authenticateToken,
    (req, res, next) =>
      roles.includes(req.user?.role) ? next() : res.status(403).json({ message: "Access denied." }),
  ];
  const bad = (res, message) => res.status(400).json({ message });
  const sendMail = (to, subject, body) =>
    mailTransport
      .sendMail({ from: process.env.EMAIL_FROM || process.env.SMTP_USER, to, subject, text: body })
      .then(() => true)
      .catch((error) => {
        console.error("Mail error:", error.message);
        return false;
      });

  /* ---------- PUBLIC: courses + free trial form ---------- */

  // Deploy check: ye number batata hai ke live server par konsa code chal raha hai.
  app.get("/api/public/version", (req, res) => res.json({ version: "v9" }));

  app.get("/api/public/courses", run(async (req, res) => {
    res.json(await query(
      `SELECT id, title, description, level, duration, category, fee,
              CASE WHEN thumbnail LIKE 'data:%' THEN 'upload' ELSE thumbnail END AS thumbnail
       FROM courses WHERE status = 'Published' ORDER BY id DESC`
    ));
  }));

  // Admin ki upload ki hui course tasveer (database mein base64) website ke liye.
  app.get("/api/public/courses/:id/image", run(async (req, res) => {
    const [row] = await query("SELECT thumbnail FROM courses WHERE id = ? AND status = 'Published'", [req.params.id]);
    const found = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/s.exec(row?.thumbnail || "");
    if (!found) return res.status(404).end();
    res.set({ "Content-Type": found[1], "Cache-Control": "public, max-age=300", "Cross-Origin-Resource-Policy": "cross-origin" });
    res.send(Buffer.from(found[2], "base64"));
  }));

  /* ---------- Website: contact form, purane courses ---------- */

  app.post("/api/public/contact", rateLimit({ windowMs: 60 * 60 * 1000, limit: 6 }), run(async (req, res) => {
    const name = text(req.body?.name, 100);
    const email = text(req.body?.email, 150);
    const message = text(req.body?.message, 2000);
    if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(res, "Enter your name, email and message.");
    await query("INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)", [name, email, message]);
    const to = process.env.EMAIL_FROM || process.env.SMTP_USER;
    if (to) await sendMail(to, "New website message", `${name} <${email}>\n\n${message}`);
    res.status(201).json({ message: "Thank you! Your message has been sent." });
  }));
  app.get("/api/x/messages", only("admin"), run(async (req, res) => {
    res.json(await query("SELECT id, name, email, message, created_at FROM contact_messages ORDER BY id DESC LIMIT 200"));
  }));
  app.delete("/api/x/messages/:id", only("admin"), run(async (req, res) => {
    await query("DELETE FROM contact_messages WHERE id = ?", [req.params.id]);
    res.json({ message: "Deleted." });
  }));
  app.post("/api/x/import-website-courses", only("admin"), run(async (req, res) => {
    const existing = await query("SELECT id, title, category, thumbnail FROM courses WHERE deleted_at IS NULL");
    const key = (c) => `${c.title}|${c.category}`.trim().toLowerCase();
    const have = new Map(existing.map((c) => [key(c), c]));
    let added = 0;
    let updated = 0;
    for (const [index, c] of require("./websiteCourses.json").entries()) {
      const old = have.get(key(c));
      if (old) {
        // Description aur fee taza hoti hai; admin ki apni upload ki hui tasveer nahi badalti.
        const picture = !old.thumbnail || String(old.thumbnail).startsWith("/site/") ? c.thumbnail : old.thumbnail;
        await query("UPDATE courses SET description = ?, thumbnail = ?, fee = IF(? > 0, ?, fee) WHERE id = ?",
          [c.description, picture, c.fee, c.fee, old.id]);
        updated += 1;
        continue;
      }
      await query(
        `INSERT INTO courses (title, code, description, learning_objectives, schedule, thumbnail, fee, category, level, duration, status, proposed_by)
         VALUES (?, ?, ?, '', '', ?, ?, ?, 'Beginner', '4 Weeks', 'Published', NULL)`,
        [c.title, `WEB-${101 + index}`, c.description, c.thumbnail, c.fee, c.category]);
      added += 1;
    }
    res.json({ message: `${added} course(s) added, ${updated} updated.` });
  }));

  const formLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 8 });
  app.post("/api/public/trial", formLimit, run(async (req, res) => {
    const b = req.body || {};
    const name = text(b.name, 100);
    const email = text(b.email, 150).toLowerCase();
    const phone = text(b.phone, 30);
    const courseTitle = text(b.course_title, 200);
    const date = text(b.preferred_date, 10);
    const time = text(b.preferred_time, 8);
    if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email)) return bad(res, "Enter your name and a valid email.");
    if (!/^\+?[0-9 ()-]{10,20}$/.test(phone)) return bad(res, "Enter the WhatsApp number with country code.");
    if (!courseTitle || !isDate(date) || !isTime(time)) return bad(res, "Select course, date and time.");
    if (date < todayPk()) return bad(res, "Choose a future date.");
    if (b.consent !== true) return bad(res, "Please tick the permission box so we can contact you.");

    const done = { message: "Thank you! Our team will contact you soon." };
    const adult = b.is_adult === true;
    const parentName = adult ? null : text(b.parent_name, 100);
    const studentEmail = adult ? "" : text(b.student_email, 150).toLowerCase();
    if (!adult && parentName.length < 2) return bad(res, "Enter the parent / guardian name.");
    if (studentEmail && !/^\S+@\S+\.\S+$/.test(studentEmail)) return bad(res, "Check the student email.");
    const digits = phone.replace(/\D/g, "").slice(-10);
    const [old] = await query(
      `SELECT id FROM trial_requests
       WHERE (email = ? OR RIGHT(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), 10) = ?)
         AND LOWER(name) = LOWER(?)
       LIMIT 1`,
      [email, digits, name]
    );
    // Ek student ek free trial: purana record hi khulta hai
    if (old) {
      await query(
        `UPDATE trial_requests SET follow_up = ?,
           admin_notes = CONCAT(COALESCE(admin_notes, ''), ?) WHERE id = ?`,
        [todayPk(), `\n[${todayPk()}] Requested again: ${courseTitle}, ${date} ${time} PKT`, old.id]
      );
      return res.json(done);
    }
    await query(
      `INSERT INTO trial_requests
        (name, email, phone, age, country, timezone, course_id, course_title,
         preferred_date, preferred_time, heard_from, message, consent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [name, email, phone, Number(b.age) > 0 && Number(b.age) < 100 ? Number(b.age) : null,
       text(b.country, 60) || null, text(b.timezone, 64) || null, Number(b.course_id) || null,
       courseTitle, date, time, text(b.heard_from, 100) || null, text(b.message, 500) || null]
    );
    await query(
      `UPDATE trial_requests SET grade = ?, gender = ?, state = ?, city = ?, parent_name = ?,
         student_email = ?, student_phone = ?, is_adult = ? WHERE email = ? AND name = ? AND grade IS NULL`,
      [text(b.grade, 40), ["male", "female"].includes(b.gender) ? b.gender : null, text(b.state, 60) || null,
       text(b.city, 60) || null, parentName, studentEmail || null, adult ? null : text(b.student_phone, 30) || null,
       adult ? 1 : 0, email, name]);
    res.status(201).json(done);
  }));

  /* ---------- Is the teacher already busy at this time? ---------- */

  async function isBusy(teacherId, date, time, ignoreTrial = 0) {
    const last = addDays(date, TRIAL_DAYS - 1);
    const trials = await query(
      `SELECT preferred_time FROM trial_requests
       WHERE teacher_id = ? AND status = 'Assigned' AND id <> ?
         AND preferred_date <= ? AND DATE_ADD(preferred_date, INTERVAL ? DAY) >= ?`,
      [teacherId, ignoreTrial, last, TRIAL_DAYS - 1, date]
    );
    if (trials.some((t) => overlaps(t.preferred_time, time))) return true;
    const classes = await query(
      `SELECT start_time FROM class_schedules
       WHERE instructor_id = ? AND status <> 'Cancelled' AND session_date BETWEEN ? AND ?`,
      [teacherId, date, last]
    );
    return classes.some((c) => overlaps(String(c.start_time), time));
  }

  /* ---------- ADMIN: trial students ---------- */

  app.get("/api/x/trials", only("admin"), run(async (req, res) => {
    res.json(await query(
      `SELECT t.*, u.name AS teacher_name FROM trial_requests t
       LEFT JOIN users u ON u.id = t.teacher_id ORDER BY t.created_at DESC`
    ));
  }));

  app.get("/api/x/trials/:id/teachers", only("admin"), run(async (req, res) => {
    const [trial] = await query("SELECT * FROM trial_requests WHERE id = ?", [req.params.id]);
    if (!trial) return res.status(404).json({ message: "Record not found." });
    // Every teacher is listed; "busy" is only a hint, the admin decides
    const teachers = await query(
      "SELECT id, name, status FROM users WHERE role = 'instructor' AND is_deleted = 0 ORDER BY name");
    const list = [];
    for (const teacher of teachers) {
      list.push({ ...teacher, busy: await isBusy(teacher.id, trial.preferred_date, trial.preferred_time, trial.id) });
    }
    res.json(list);
  }));

  app.put("/api/x/trials/:id", only("admin"), run(async (req, res) => {
    const [trial] = await query("SELECT * FROM trial_requests WHERE id = ?", [req.params.id]);
    if (!trial) return res.status(404).json({ message: "Record not found." });
    const b = req.body || {};
    const next = {
      status: STATUSES.includes(b.status) ? b.status : trial.status,
      preferred_date: isDate(b.preferred_date || "") ? b.preferred_date : trial.preferred_date,
      preferred_time: isTime(b.preferred_time || "") ? b.preferred_time : trial.preferred_time,
      teacher_id: b.teacher_id !== undefined ? Number(b.teacher_id) || null : trial.teacher_id,
      meeting_link: b.meeting_link !== undefined ? text(b.meeting_link, 500) || null : trial.meeting_link,
      reason: b.reason !== undefined ? text(b.reason, 200) || null : trial.reason,
      admin_notes: b.admin_notes !== undefined ? text(b.admin_notes, 4000) || null : trial.admin_notes,
      follow_up: b.follow_up !== undefined ? (isDate(b.follow_up) ? b.follow_up : null) : trial.follow_up,
      student_email: b.student_email !== undefined ? text(b.student_email, 150).toLowerCase() || null : trial.student_email,
    };
    if (next.meeting_link && !/^https:\/\//i.test(next.meeting_link)) return bad(res, "The meeting link must start with https://");
    if (next.status === "Assigned") {
      if (!next.teacher_id) return bad(res, "Select a teacher.");
      if (!next.meeting_link) return bad(res, "Add the Zoom / Meet link.");
    }
    const keys = Object.keys(next);
    await query(
      `UPDATE trial_requests SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`,
      [...keys.map((k) => next[k]), trial.id]
    );

    let emailed = false;
    const newlyAssigned = next.status === "Assigned" &&
      (trial.status !== "Assigned" || next.meeting_link !== trial.meeting_link ||
       next.preferred_date !== trial.preferred_date || next.preferred_time !== trial.preferred_time);
    if (newlyAssigned) {
      const at = new Date(`${next.preferred_date}T${next.preferred_time.slice(0, 5)}:00+05:00`);
      let when;
      try {
        when = at.toLocaleString("en-US", { dateStyle: "full", timeStyle: "short", timeZone: trial.timezone || "Asia/Karachi" });
      } catch {
        when = at.toLocaleString("en-US", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Karachi" });
      }
      emailed = await sendMail(trial.email, "Campus 95: your free trial class",
        `Dear ${trial.name},\n\nYour ${TRIAL_DAYS}-day free trial for ${trial.course_title}.\n` +
        `First class: ${when} (${trial.timezone || "Asia/Karachi"})\nSame time every day.\nLink: ${next.meeting_link}\n\nCampus 95`);
    }
    res.json({ message: "Saved.", emailed });
  }));

  app.delete("/api/x/trials/:id", only("admin"), run(async (req, res) => {
    await query("DELETE FROM trial_requests WHERE id = ?", [req.params.id]);
    res.json({ message: "Deleted." });
  }));

  // Student agree: account + pehli invoice
  app.post("/api/x/trials/:id/join", only("admin"), run(async (req, res) => {
    const [trial] = await query("SELECT * FROM trial_requests WHERE id = ?", [req.params.id]);
    if (!trial) return res.status(404).json({ message: "Record not found." });
    if (trial.status === "Joined") return res.status(409).json({ message: "This student has already joined." });
    const fee = Number(req.body?.fee);
    const currency = text(req.body?.currency, 5).toUpperCase();
    const due = text(req.body?.due_date, 10);
    if (!(fee > 0) || !/^[A-Z]{3}$/.test(currency) || !isDate(due)) return bad(res, "Enter fee, currency and due date.");

    const login = trial.student_email || trial.email;
    let [user] = await query("SELECT id, role, name FROM users WHERE email = ?", [login]);
    // Ek parent ke do bachche: har student ka login email alag hona chahiye
    if (user && user.role === "student" && user.name.trim().toLowerCase() !== trial.name.trim().toLowerCase()) {
      return res.status(409).json({ message: `${login} is already the login of ${user.name}. Add a different "Student login email", save, then try again.` });
    }
    if (user && user.role !== "student") return res.status(409).json({ message: "This email belongs to a staff account." });
    if (user) {
      await query("UPDATE users SET status = 'approved', is_deleted = 0 WHERE id = ?", [user.id]);
    } else {
      // The student sets a password with "Forgot Password"
      const hash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 12);
      const created = await query(
        `INSERT INTO users (name, email, password, role, status, email_verified)
         VALUES (?, ?, ?, 'student', 'approved', 1)`,
        [trial.name, login, hash]
      );
      user = { id: created.insertId };
      await query("UPDATE users SET whatsapp = ?, country = ?, timezone = ? WHERE id = ?",
        [trial.phone, trial.country, trial.timezone, user.id]);
    }

    await query(
      `UPDATE users SET age = ?, grade = ?, gender = ?, state = ?, city = ?, parent_name = ?, parent_email = ?, parent_phone = ?
       WHERE id = ?`,
      [trial.age, trial.grade, trial.gender, trial.state, trial.city, trial.parent_name,
       trial.is_adult ? null : trial.email, trial.is_adult ? null : trial.phone, user.id]);

    await query(
      "UPDATE users SET student_id = CONCAT('STD-', LPAD(id, 4, '0')) WHERE id = ? AND (student_id IS NULL OR student_id = '')",
      [user.id]);
    // Batch chuna ho to enrollment bhi (fee verify hone par active hoti hai)
    const batchId = Number(req.body?.course_batch_id) || 0;
    if (batchId) {
      const [enrolled] = await query(
        "SELECT student_id FROM course_enrollments WHERE student_id = ? AND course_batch_id = ?", [user.id, batchId]);
      if (!enrolled) {
        await query(
          "INSERT INTO course_enrollments (student_id, course_batch_id, status) VALUES (?, ?, 'Pending Payment')",
          [user.id, batchId]);
      }
    }

    const invoice = await query(
      `INSERT INTO invoices (invoice_number, student_id, course_title, billing_type, currency, course_fee,
         previous_balance, discount, total_due, invoice_date, due_date, status)
       VALUES (?, ?, ?, 'monthly', ?, ?, 0, 0, ?, CURDATE(), ?, 'Unpaid')`,
      [`TMP-${Date.now()}`, user.id, trial.course_title, currency, fee, fee, due]
    );
    await query("UPDATE invoices SET invoice_number = ? WHERE id = ?",
      [generateInvoiceNumber(invoice.insertId), invoice.insertId]);
    await query("INSERT INTO invoice_items (invoice_id, course_title, amount) VALUES (?, ?, ?)",
      [invoice.insertId, trial.course_title, fee]);
    await query("UPDATE trial_requests SET status = 'Joined', student_id = ?, follow_up = NULL WHERE id = ?",
      [user.id, trial.id]);

    await autoSend("invoice", invoice.insertId, req);
    const site = process.env.FRONTEND_URL || "";
    const emailed = await sendMail(trial.email, "Welcome to Campus 95",
      `Dear ${trial.parent_name || trial.name},\n\nThe account for ${trial.name} is ready.\nLogin email: ${login}\nSet the password using "Forgot Password" at ${site}/login\n\nCampus 95`);
    res.json({ message: "Student account and invoice created.", emailed, invoice_id: invoice.insertId });
  }));

  /* ---------- Timetable ---------- */

  const teacherId = (req) => (req.user.role === "instructor" ? req.user.id : Number(req.query.teacher_id) || null);

  // Next 7 days: regular and trial classes, with clashes
  app.get("/api/x/timetable", only("instructor", "admin"), run(async (req, res) => {
    const id = teacherId(req);
    const from = todayPk();
    const to = addDays(from, 6);
    const classes = await query(
      `SELECT cs.session_date AS date, cs.start_time AS time, cs.meeting_link AS link,
              c.title, u.name AS teacher, cs.instructor_id AS teacher_id
       FROM class_schedules cs JOIN courses c ON c.id = cs.course_id
       JOIN users u ON u.id = cs.instructor_id
       WHERE cs.status <> 'Cancelled' AND cs.session_date BETWEEN ? AND ?
         AND (? IS NULL OR cs.instructor_id = ?)`,
      [from, to, id, id]
    );
    const trials = await query(
      `SELECT t.preferred_date, t.preferred_time AS time, t.meeting_link AS link, t.course_title,
              t.name AS student, u.name AS teacher, t.teacher_id
       FROM trial_requests t JOIN users u ON u.id = t.teacher_id
       WHERE t.status = 'Assigned' AND (? IS NULL OR t.teacher_id = ?)`,
      [id, id]
    );
    const rows = classes.map((c) => ({ ...c, trial: false }));
    for (const t of trials) {
      for (let i = 0; i < TRIAL_DAYS; i++) {
        const date = addDays(t.preferred_date, i);
        if (date >= from && date <= to) {
          rows.push({ date, time: t.time, link: t.link, teacher: t.teacher, teacher_id: t.teacher_id,
                      title: `Trial: ${t.course_title} (${t.student})`, trial: true });
        }
      }
    }
    rows.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
    for (const row of rows) {
      row.clash = rows.some((other) => other !== row && other.teacher_id === row.teacher_id &&
        other.date === row.date && overlaps(String(other.time), String(row.time)));
    }
    res.json(rows);
  }));

  registerClasses(app, { query, only, run, bad, sendMail });

  /* ---------- Expenses (manual): edit / delete ---------- */

  app.put("/api/x/expenses/:id", only("admin"), run(async (req, res) => {
    const b = req.body || {};
    const amount = Number(b.amount);
    if (!(amount > 0) || !isDate(b.payment_date || "")) return bad(res, "Enter amount and date.");
    await query("UPDATE expenses SET category = ?, description = ?, amount = ?, currency = ?, payment_date = ?, payment_method = ? WHERE id = ?",
      [text(b.category, 80), text(b.description, 500), amount, text(b.currency, 5) || "PKR", b.payment_date, text(b.payment_method, 40), req.params.id]);
    res.json({ message: "Saved." });
  }));
  app.delete("/api/x/expenses/:id", only("admin"), run(async (req, res) => {
    await query("DELETE FROM expenses WHERE id = ?", [req.params.id]);
    res.json({ message: "Deleted." });
  }));

  /* ---------- Course edit (naam, category, tafseel, tasveer) ---------- */

  app.put("/api/x/courses/:id", only("admin"), run(async (req, res) => {
    const b = req.body || {};
    const title = text(b.title, 200);
    if (!title) return bad(res, "Enter the course name.");
    await query("UPDATE courses SET title = ?, category = ?, description = ? WHERE id = ?",
      [title, text(b.category, 60) || "Academics", String(b.description ?? "").trim().slice(0, 8000), req.params.id]);
    if (/^(data:image\/(jpeg|png|webp);base64,|https:\/\/|\/site\/)/.test(b.thumbnail || "")) {
      await query("UPDATE courses SET thumbnail = ? WHERE id = ?", [b.thumbnail, req.params.id]);
    }
    res.json({ message: "Course details saved." });
  }));

  /* ---------- Study material (links) ---------- */

  const coursesOf = (user) =>
    user.role === "instructor"
      ? query(`SELECT DISTINCT c.id, c.title FROM courses c
               JOIN course_batches b ON b.course_id = c.id WHERE b.instructor_id = ?`, [user.id])
      : user.role === "student"
        ? query(`SELECT DISTINCT c.id, c.title FROM courses c
                 JOIN course_batches b ON b.course_id = c.id
                 JOIN course_enrollments e ON e.course_batch_id = b.id
                 WHERE e.student_id = ? AND e.status = 'Active'
                   AND NOT EXISTS (SELECT 1 FROM users l WHERE l.id = e.student_id AND l.lms_locked = 1)`, [user.id])
        : query("SELECT id, title FROM courses WHERE deleted_at IS NULL ORDER BY title");

  app.get("/api/x/materials", only("admin", "instructor", "student"), run(async (req, res) => {
    const courses = await coursesOf(req.user);
    const materials = courses.length
      ? await query(
          `SELECT m.*, c.title AS course_title FROM study_materials m JOIN courses c ON c.id = m.course_id
           WHERE m.course_id IN (?) ORDER BY m.created_at DESC`,
          [courses.map((c) => c.id)])
      : [];
    res.json({ courses, materials });
  }));
  app.post("/api/x/materials", only("admin", "instructor"), run(async (req, res) => {
    const courseId = Number(req.body?.course_id);
    const title = text(req.body?.title, 200);
    const url = text(req.body?.url, 500);
    const allowed = (await coursesOf(req.user)).some((c) => c.id === courseId);
    if (!allowed || !title || !/^https:\/\//i.test(url)) return bad(res, "Enter course, title and an https link.");
    await query("INSERT INTO study_materials (course_id, title, url, note, created_by) VALUES (?, ?, ?, ?, ?)",
      [courseId, title, url, text(req.body?.note, 500) || null, req.user.id]);
    res.status(201).json({ message: "Saved." });
  }));
  app.delete("/api/x/materials/:id", only("admin", "instructor"), run(async (req, res) => {
    const admin = req.user.role === "admin";
    await query(`DELETE FROM study_materials WHERE id = ?${admin ? "" : " AND created_by = ?"}`,
      admin ? [req.params.id] : [req.params.id, req.user.id]);
    res.json({ message: "Deleted." });
  }));

  /* ---------- Student progress + notifications ---------- */

  app.get("/api/x/progress", only("student"), run(async (req, res) => {
    const id = req.user.id;
    const [attendance] = await query(
      `SELECT COUNT(*) AS total, SUM(mark) AS present FROM (
         SELECT status IN ('Present','Late') AS mark FROM attendance_records WHERE student_id = ? AND status <> 'Holiday'
         UNION ALL
         SELECT status = 'Completed' AS mark FROM class_sessions WHERE student_id = ? AND status IN ('Completed','Student Absent')
       ) marks`, [id, id]);
    const assignments = await query(
      `SELECT a.title, s.marks_obtained AS marks, a.total_marks AS total
       FROM assignment_submissions s JOIN assignments a ON a.id = s.assignment_id
       WHERE s.student_id = ? AND s.marks_obtained IS NOT NULL ORDER BY a.id`, [id]);
    const exams = await query(
      `SELECT e.title, r.marks_obtained AS marks, e.total_marks AS total
       FROM exam_results r JOIN exams e ON e.id = r.exam_id
       WHERE r.student_id = ? AND e.result_published = 1 AND r.marks_obtained IS NOT NULL ORDER BY e.exam_date`, [id]);
    res.json({ attendance: { total: Number(attendance.total), present: Number(attendance.present || 0) }, assignments, exams });
  }));

  app.get("/api/x/notifications", only("student"), run(async (req, res) => {
    const id = req.user.id;
    const invoices = await query(
      `SELECT invoice_number, due_date FROM invoices
       WHERE student_id = ? AND status IN ('Unpaid','Overdue','Rejected') ORDER BY due_date LIMIT 5`, [id]);
    const classes = await query(
      `SELECT c.title, cs.session_date, cs.start_time FROM class_schedules cs
       JOIN class_schedule_students s ON s.class_schedule_id = cs.id
       JOIN courses c ON c.id = cs.course_id
       WHERE s.student_id = ? AND cs.status = 'Scheduled' AND cs.session_date BETWEEN ? AND ?
       ORDER BY cs.session_date LIMIT 5`, [id, todayPk(), addDays(todayPk(), 2)]);
    const results = await query(
      `SELECT e.title FROM exam_results r JOIN exams e ON e.id = r.exam_id
       WHERE r.student_id = ? AND e.result_published = 1 AND e.exam_date >= ? LIMIT 5`,
      [id, addDays(todayPk(), -14)]);
    res.json([
      ...invoices.map((i) => ({ text: `Invoice ${i.invoice_number} is unpaid (due ${i.due_date})`, to: "/student-payments" })),
      ...classes.map((c) => ({ text: `${c.title} class: ${c.session_date} ${String(c.start_time).slice(0, 5)} PKT`, to: "/student-classes" })),
      ...results.map((r) => ({ text: `Result published: ${r.title}`, to: "/student-results" })),
    ]);
  }));

  /* ---------- Certificates ---------- */

  app.get("/api/x/certificates", only("admin", "student"), run(async (req, res) => {
    const admin = req.user.role === "admin";
    const certificates = await query(
      `SELECT k.id, k.issued_on, u.name AS student_name, c.title AS course_title
       FROM certificates k JOIN users u ON u.id = k.student_id JOIN courses c ON c.id = k.course_id
       ${admin ? "" : "WHERE k.student_id = ?"} ORDER BY k.id DESC`,
      admin ? [] : [req.user.id]);
    if (!admin) return res.json({ certificates });
    const courses = await query("SELECT id, title, category FROM courses WHERE deleted_at IS NULL ORDER BY title");
    res.json({
      certificates,
      students: await query("SELECT id, name, email FROM users WHERE role = 'student' AND status = 'approved' AND is_deleted = 0 ORDER BY name"),
      courses: courses.filter(certificate.isEligible),
    });
  }));
  app.post("/api/x/certificates", only("admin"), run(async (req, res) => {
    const student = Number(req.body?.student_id);
    const course = Number(req.body?.course_id);
    const gender = req.body?.gender;
    const date = String(req.body?.issued_on || todayPk());
    const photo = req.body?.photo || null;
    if (!student || !course) return bad(res, "Select a student and a course.");
    if (!["male", "female"].includes(gender)) return bad(res, "Select male or female.");
    if (!isDate(date)) return bad(res, "Enter a valid completion date.");
    if (photo && !certificate.isPhoto(photo)) return bad(res, "Use a JPG or PNG photo.");
    const [found] = await query("SELECT title, category FROM courses WHERE id = ?", [course]);
    if (!certificate.isEligible(found)) return bad(res, "Certificates are only for Quran and Islamic Studies courses.");
    await query(
      `INSERT INTO certificates (student_id, course_id, issued_on, gender, reg_no, photo) VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE issued_on = VALUES(issued_on), gender = VALUES(gender),
         reg_no = COALESCE(VALUES(reg_no), reg_no), photo = COALESCE(VALUES(photo), photo)`,
      [student, course, date, gender, text(req.body?.reg_no, 30) || null, photo]);
    res.status(201).json({ message: "Certificate issued." });
  }));
  app.delete("/api/x/certificates/:id", only("admin"), run(async (req, res) => {
    await query("DELETE FROM certificates WHERE id = ?", [req.params.id]);
    res.json({ message: "Deleted." });
  }));

  const sendPdf = (res, name, draw, options) =>
    import("pdfkit").then((module) => {
      const PDFDocument = module.default || module;
      const doc = new PDFDocument(options);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${name.replace(/[^\w.-]/g, "_")}.pdf"`);
      doc.pipe(res);
      draw(doc);
      doc.end();
    });

  app.get("/api/x/certificates/:id/pdf", only("admin", "student"), run(async (req, res) => {
    const [row] = await query(
      `SELECT k.*, u.name, c.title FROM certificates k JOIN users u ON u.id = k.student_id
       JOIN courses c ON c.id = k.course_id WHERE k.id = ?`, [req.params.id]);
    if (!row || (req.user.role !== "admin" && row.student_id !== req.user.id)) {
      return res.status(404).json({ message: "Not found." });
    }
    let photo = row.photo;
    if (!photo) {
      try {
        const [student] = await query("SELECT profile_photo FROM users WHERE id = ?", [row.student_id]);
        photo = student?.profile_photo;
      } catch (error) {
        console.error("Profile photo:", error.message);
      }
    }
    await sendPdf(res, `certificate-${row.id}`, (doc) => certificate.draw(doc, {
      name: row.name, course: row.title, gender: row.gender, date: row.issued_on, photo,
      regNo: row.reg_no || 9500000 + row.id,
    }), { size: certificate.PAGE, margin: 0 });
  }));

  /* ---------- Fee receipt ---------- */

  app.get("/api/x/receipt/:invoiceId", only("admin", "student"), run(async (req, res) => {
    const [row] = await query(
      `SELECT i.*, u.name FROM invoices i JOIN users u ON u.id = i.student_id WHERE i.id = ?`, [req.params.invoiceId]);
    if (!row || (req.user.role !== "admin" && row.student_id !== req.user.id)) {
      return res.status(404).json({ message: "Not found." });
    }
    if (row.status !== "Paid") return res.status(409).json({ message: "This payment has not been verified yet." });
    const receipt = row.receipt_number || `RCPT-${String(row.id).padStart(5, "0")}`;
    await sendPdf(res, receipt, (doc) => {
      doc.image(require("./logo"), 36, 24, { width: 110 });
      doc.y = 96;
      doc.font("Helvetica-Bold").fontSize(14).fillColor("#f97316").text("FEE RECEIPT", 36).moveDown();
      doc.font("Helvetica").fontSize(11).fillColor("#0f172a");
      for (const [label, value] of [
        ["Receipt No", receipt], ["Invoice No", row.invoice_number], ["Student", row.name],
        ["Course", row.course_title],
        ...monthNames(row).map((month) => [month, `${row.currency} ${(Number(row.course_fee) / 3).toFixed(2)} - Paid`]),
        ["Amount received", `${row.currency} ${Number(row.total_due).toFixed(2)}`],
        ["Verified on", row.verified_at ? String(new Date(row.verified_at).toISOString().slice(0, 10)) : "-"],
      ]) doc.text(`${label}: ${value}`).moveDown(0.4);
      doc.moveDown().fillColor("#475569").text("Thank you for your payment.");
    }, { size: "A5", margin: 36 });
  }));

  /* ---------- Admin: overdue, graph, activity, staff ---------- */

  app.get("/api/x/overdue", only("admin"), run(async (req, res) => {
    res.json(await query(
      `SELECT i.id, i.invoice_number, u.name AS student_name, i.total_due, i.currency, i.due_date,
              DATEDIFF(CURDATE(), i.due_date) AS days_late
       FROM invoices i JOIN users u ON u.id = i.student_id
       WHERE i.status IN ('Unpaid','Overdue','Rejected') AND i.due_date < CURDATE()
       ORDER BY i.due_date LIMIT 100`));
  }));

  app.get("/api/x/finance-graph", only("admin"), run(async (req, res) => {
    const [y, m] = todayPk().split("-").map(Number);
    const from = new Date(Date.UTC(y, m - 6, 1)).toISOString().slice(0, 10);
    const income = await query(
      `SELECT DATE_FORMAT(COALESCE(verified_at, invoice_date), '%Y-%m') AS month, currency, SUM(total_due) AS amount
       FROM invoices WHERE status = 'Paid' AND COALESCE(verified_at, invoice_date) >= ? GROUP BY month, currency`, [from]);
    const payroll = await query(
      `SELECT DATE_FORMAT(payment_date, '%Y-%m') AS month, currency, SUM(net_salary) AS amount
       FROM staff_payroll WHERE status = 'Paid' AND payment_date >= ? GROUP BY month, currency`, [from]);
    const slips = await query(
      `SELECT DATE_FORMAT(paid_at, '%Y-%m') AS month, currency, SUM(net_salary) AS amount
       FROM teacher_salary_slips WHERE status = 'Paid' AND paid_at >= ? GROUP BY month, currency`, [from]);
    const other = await query(
      `SELECT DATE_FORMAT(payment_date, '%Y-%m') AS month, currency, SUM(amount) AS amount
       FROM expenses WHERE payment_date >= ? GROUP BY month, currency`, [from]);
    const rows = {};
    const add = (list, key) => list.forEach((r) => {
      const id = `${r.currency}|${r.month}`;
      rows[id] ||= { currency: r.currency, month: r.month, income: 0, expense: 0 };
      rows[id][key] += Number(r.amount);
    });
    add(income, "income");
    [payroll, slips, other].forEach((list) => add(list, "expense"));
    res.json(Object.values(rows).sort((a, b) => a.month.localeCompare(b.month)));
  }));

  app.get("/api/x/activity", only("admin"), run(async (req, res) => {
    res.json(await query("SELECT * FROM activity_log ORDER BY id DESC LIMIT 500"));
  }));

  app.get("/api/x/me", only("admin", "instructor", "student"), run(async (req, res) => {
    const [row] = await query("SELECT staff_role FROM users WHERE id = ?", [req.user.id]);
    res.json({ staffRole: row?.staff_role || null });
  }));

  app.get("/api/x/staff", only("admin"), run(async (req, res) => {
    res.json(await query("SELECT id, name, email, status, staff_role FROM users WHERE role = 'admin' AND is_deleted = 0 ORDER BY id"));
  }));
  app.post("/api/x/staff", only("admin"), run(async (req, res) => {
    const name = text(req.body?.name, 100);
    const email = text(req.body?.email, 150).toLowerCase();
    if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email)) return bad(res, "Enter name and email.");
    const [exists] = await query("SELECT id FROM users WHERE email = ?", [email]);
    if (exists) return res.status(409).json({ message: "This email already exists." });
    const hash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 12);
    // staff_role pehle set karte hain taake account kabhi full admin na bane
    const created = await query(
      `INSERT INTO users (name, email, password, role, status, email_verified, staff_role)
       VALUES (?, ?, ?, 'admin', 'approved', 1, 'accountant')`, [name, email, hash]);
    await sendMail(email, "Campus 95 accountant account",
      `Dear ${name}, your account is ready. Use "Forgot Password" on the login page to set your password.`);
    res.status(201).json({ message: "Accountant added.", id: created.insertId });
  }));
  app.delete("/api/x/staff/:id", only("admin"), run(async (req, res) => {
    // Only accountants can be removed
    await query("UPDATE users SET is_deleted = 1 WHERE id = ? AND staff_role = 'accountant'", [req.params.id]);
    res.json({ message: "Access removed." });
  }));
}

module.exports = { register };
