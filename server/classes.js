/* Class Management: ek hi table mein recurring (Islamic) aur single (Subject) classes.
   Time Pakistan ka. Routes: /api/x/classes...  */
const { isEligible } = require("./certificate");

const STATUSES = ["Pending", "Completed", "Student Absent", "Teacher Absent", "Cancelled", "Holiday"];
const MAX_SESSIONS = 2000;

const text = (v, n) => String(v ?? "").trim().slice(0, n);
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isTime = (v) => /^([01]\d|2[0-3]):[0-5]\d(:\d{2})?$/.test(v);
const isLink = (v) => !v || /^https:\/\//i.test(v);
const minutesOf = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const today = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);

function datesBetween(start, end, days) {
  const list = [];
  for (let t = Date.parse(start); t <= Date.parse(end); t += 86400000) {
    if (days.includes(new Date(t).getUTCDay())) list.push(new Date(t).toISOString().slice(0, 10));
  }
  return list;
}

// Group class (ek teacher, ek waqt, kai students) ki duration ek hi dafa ginte hain.
function report(sessions) {
  const count = (status) => sessions.filter((s) => s.status === status).length;
  const slots = (list, value) => [...new Map(list.map((s) => [`${s.teacher_id}|${s.session_date}|${s.start_time}`, value(s)])).values()]
    .reduce((sum, n) => sum + n, 0);
  const done = sessions.filter((s) => s.status === "Completed");
  const actual = slots(done, (s) => Number(s.actual_minutes || 0));
  const doneSlots = slots(done, () => 1);
  const present = done.length;
  const absent = count("Student Absent");
  return {
    scheduled: sessions.filter((s) => s.status !== "Holiday").length,
    completed: present,
    studentAbsent: absent,
    teacherAbsent: count("Teacher Absent"),
    cancelled: count("Cancelled"),
    pending: count("Pending"),
    replacement: sessions.filter((s) => s.replacement_of).length,
    scheduledMinutes: slots(sessions.filter((s) => !["Holiday", "Cancelled"].includes(s.status)), (s) => Number(s.duration)),
    actualMinutes: actual,
    averageMinutes: doneSlots ? Math.round(actual / doneSlots) : 0,
    attendance: present + absent ? Math.round((present * 100) / (present + absent)) : 0,
  };
}

module.exports = function registerClasses(app, { query, only, run, bad, sendMail }) {
  const studentsOfTeacher = (teacherId) => query(
    `SELECT DISTINCT u.id, u.name, b.course_id FROM course_enrollments e
     JOIN course_batches b ON b.id = e.course_batch_id
     JOIN users u ON u.id = e.student_id
     WHERE e.status = 'Active' AND u.is_deleted = 0
       AND (b.instructor_id = ? OR EXISTS (SELECT 1 FROM batch_instructors bi WHERE bi.batch_id = b.id AND bi.instructor_id = ?))`,
    [teacherId, teacherId]);

  // Parent ka email pehle, warna student ka.
  async function tell(studentIds, subject, lines) {
    if (!studentIds.length) return;
    const people = await query("SELECT name, email, parent_email FROM users WHERE id IN (?)", [studentIds]);
    await Promise.all(people.map((p) =>
      sendMail(p.parent_email || p.email, subject, `Dear Parent/Student,\n\nStudent: ${p.name}\n${lines}\n\nCampus 95`)));
  }

  app.get("/api/x/classes/options", only("admin", "instructor"), run(async (req, res) => {
    const courses = await query("SELECT id, title, category FROM courses ORDER BY title");
    const typed = courses.map((c) => ({ id: c.id, title: c.title, type: isEligible(c) ? "islamic" : "subject" }));
    if (req.user.role === "instructor") {
      const mine = await studentsOfTeacher(req.user.id);
      return res.json({ courses: typed.filter((c) => mine.some((m) => m.course_id === c.id)), students: mine, teachers: [] });
    }
    res.json({
      courses: typed,
      students: await query("SELECT id, name, email FROM users WHERE role = 'student' AND status = 'approved' AND is_deleted = 0 ORDER BY name"),
      teachers: await query("SELECT id, name FROM users WHERE role = 'instructor' AND is_deleted = 0 ORDER BY name"),
    });
  }));

  app.get("/api/x/classes", only("admin", "instructor", "student"), run(async (req, res) => {
    const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month) ? req.query.month : today().slice(0, 7);
    const [y, m] = month.split("-").map(Number);
    const where = ["s.session_date BETWEEN ? AND ?"];
    const values = [`${month}-01`, `${month}-${new Date(Date.UTC(y, m, 0)).getUTCDate()}`];
    const filter = (column, value) => { if (value) { where.push(`s.${column} = ?`); values.push(value); } };
    if (req.user.role === "student") filter("student_id", req.user.id);
    else filter("student_id", Number(req.query.student_id));
    if (req.user.role === "instructor") filter("teacher_id", req.user.id);
    else filter("teacher_id", Number(req.query.teacher_id));
    filter("course_id", Number(req.query.course_id));
    filter("course_type", ["islamic", "subject"].includes(req.query.type) ? req.query.type : "");
    const sessions = await query(
      `SELECT s.*, st.name AS student_name, t.name AS teacher_name, c.title AS course_title,
              COALESCE(st.lms_locked, 0) AS locked
       FROM class_sessions s
       JOIN users st ON st.id = s.student_id JOIN users t ON t.id = s.teacher_id
       JOIN courses c ON c.id = s.course_id
       WHERE ${where.join(" AND ")} ORDER BY s.session_date, s.start_time, st.name`, values);
    if (req.user.role === "student") {
      for (const s of sessions) if (Number(s.locked)) s.meeting_link = null;
    }
    res.json({ sessions, report: report(sessions) });
  }));

  app.post("/api/x/classes", only("admin", "instructor"), run(async (req, res) => {
    const b = req.body || {};
    const teacherId = req.user.role === "instructor" ? req.user.id : Number(b.teacher_id);
    const courseId = Number(b.course_id);
    const students = [...new Set((Array.isArray(b.student_ids) ? b.student_ids : []).map(Number).filter(Boolean))];
    const time = text(b.start_time, 5);
    const duration = Number(b.duration);
    const link = text(b.meeting_link, 500);
    const start = text(b.start_date, 10);
    if (!teacherId || !courseId || !students.length) return bad(res, "Select teacher, course and at least one student.");
    if (!isTime(time) || !(duration >= 10 && duration <= 240) || !isDate(start)) return bad(res, "Enter date, time and duration.");
    if (!isLink(link)) return bad(res, "The meeting link must start with https://");
    const [course] = await query("SELECT title, category FROM courses WHERE id = ?", [courseId]);
    if (!course) return bad(res, "Course not found.");
    if (req.user.role === "instructor") {
      const mine = await studentsOfTeacher(req.user.id);
      if (!students.every((id) => mine.some((s) => s.id === id && s.course_id === courseId))) {
        return res.status(403).json({ message: "You can only schedule your own students." });
      }
    }

    let dates = [start];
    let planDays = null;
    if (b.mode === "recurring") {
      const days = (Array.isArray(b.days) ? b.days : []).map(Number).filter((d) => d >= 0 && d <= 6);
      const end = text(b.end_date, 10);
      if (!days.length || !isDate(end) || end < start) return bad(res, "Select class days and an end date.");
      if (Date.parse(end) - Date.parse(start) > 370 * 86400000) return bad(res, "Schedule up to one year at a time.");
      dates = datesBetween(start, end, days);
      planDays = days.join(",");
    }
    if (!dates.length) return bad(res, "No class day falls between these dates.");
    if (dates.length * students.length > MAX_SESSIONS) return bad(res, "Too many classes at once. Choose a shorter period.");

    const busy = await query(
      "SELECT student_id, teacher_id, session_date, start_time, duration FROM class_sessions WHERE status <> 'Cancelled' AND session_date IN (?) AND (teacher_id = ? OR student_id IN (?))",
      [dates, teacherId, students]);
    const at = minutesOf(time);
    const overlap = (x) => at < minutesOf(x.start_time) + x.duration && minutesOf(x.start_time) < at + duration;
    const rows = [];
    let skipped = 0;
    let teacherClash = 0;
    const planIds = new Map();
    for (const student of students) {
      for (const date of dates) {
        if (busy.some((x) => x.student_id === student && x.session_date === date && overlap(x))) { skipped += 1; continue; }
        if (busy.some((x) => x.teacher_id === teacherId && x.session_date === date && overlap(x))) teacherClash += 1;
        if (planDays && !planIds.has(student)) {
          const plan = await query(
            "INSERT INTO class_plans (student_id, teacher_id, course_id, days, start_time, duration, meeting_link, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [student, teacherId, courseId, planDays, time, duration, link || null, start, b.end_date]);
          planIds.set(student, plan.insertId);
        }
        rows.push([planIds.get(student) || null, student, teacherId, courseId, isEligible(course) ? "islamic" : "subject",
          date, time, duration, link || null, req.user.id]);
      }
    }
    if (rows.length) {
      await query(
        "INSERT INTO class_sessions (plan_id, student_id, teacher_id, course_id, course_type, session_date, start_time, duration, meeting_link, created_by) VALUES ?",
        [rows]);
      await tell([...new Set(rows.map((r) => r[1]))], "Campus 95: classes scheduled",
        `Course: ${course.title}\nFrom: ${dates[0]}\nTime: ${time} (Pakistan time)${link ? `\nLink: ${link}` : ""}`);
    }
    res.status(201).json({
      message: `${rows.length} class(es) scheduled.` +
        (skipped ? ` ${skipped} skipped (student already has a class then).` : "") +
        (teacherClash ? ` Note: the teacher already has another class at this time on ${teacherClash} of them.` : ""),
    });
  }));

  const load = async (req, res) => {
    const [row] = await query("SELECT * FROM class_sessions WHERE id = ?", [req.params.id]);
    if (!row || (req.user.role === "instructor" && row.teacher_id !== req.user.id)) {
      res.status(404).json({ message: "Class not found." });
      return null;
    }
    return row;
  };

  app.put("/api/x/classes/:id", only("admin", "instructor"), run(async (req, res) => {
    const row = await load(req, res);
    if (!row) return;
    const b = req.body || {};
    const admin = req.user.role === "admin";
    const next = {};
    if (b.status !== undefined) {
      if (!STATUSES.includes(b.status)) return bad(res, "Unknown status.");
      if (["Completed", "Student Absent", "Teacher Absent"].includes(b.status) && row.session_date > today()) {
        return bad(res, "Attendance can be marked on or after the class date.");
      }
      next.status = b.status;
    }
    if (b.actual_minutes !== undefined) {
      const n = Number(b.actual_minutes);
      next.actual_minutes = b.actual_minutes === "" ? null : Math.max(0, Math.min(300, Math.round(n) || 0));
    }
    for (const [key, size] of [["lesson", 300], ["progress", 300], ["homework", 500], ["remarks", 500]]) {
      if (b[key] !== undefined) next[key] = text(b[key], size) || null;
    }
    if ((next.status || row.status) === "Completed" && !(next.actual_minutes ?? row.actual_minutes)) {
      return bad(res, "Enter the actual class duration in minutes.");
    }
    if (admin) {
      if (b.session_date !== undefined && isDate(b.session_date)) next.session_date = b.session_date;
      if (b.start_time !== undefined && isTime(b.start_time)) next.start_time = b.start_time.slice(0, 5);
      if (Number(b.duration) >= 10) next.duration = Math.min(240, Number(b.duration));
      if (b.meeting_link !== undefined) {
        if (!isLink(b.meeting_link)) return bad(res, "The meeting link must start with https://");
        next.meeting_link = text(b.meeting_link, 500) || null;
      }
    }
    const keys = Object.keys(next);
    if (!keys.length) return bad(res, "Nothing to save.");
    await query(`UPDATE class_sessions SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`,
      [...keys.map((k) => next[k]), row.id]);
    const moved = (next.session_date && next.session_date !== row.session_date) ||
      (next.start_time && next.start_time !== String(row.start_time).slice(0, 5));
    if (moved || (next.status === "Cancelled" && row.status !== "Cancelled")) {
      await tell([row.student_id], "Campus 95: class schedule updated",
        next.status === "Cancelled" ? `The class on ${row.session_date} is cancelled.`
          : `The class is now on ${next.session_date || row.session_date} at ${next.start_time || String(row.start_time).slice(0, 5)} (Pakistan time).`);
    }
    res.json({ message: "Saved." });
  }));

  app.post("/api/x/classes/:id/replacement", only("admin", "instructor"), run(async (req, res) => {
    const row = await load(req, res);
    if (!row) return;
    const date = text(req.body?.session_date, 10);
    const time = text(req.body?.start_time, 5);
    if (!isDate(date) || !isTime(time) || date < today()) return bad(res, "Choose a future date and a time.");
    const [done] = await query("SELECT id FROM class_sessions WHERE replacement_of = ? AND status <> 'Cancelled'", [row.id]);
    if (done) return bad(res, "A replacement is already scheduled for this class.");
    await query(
      "INSERT INTO class_sessions (student_id, teacher_id, course_id, course_type, session_date, start_time, duration, meeting_link, replacement_of, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [row.student_id, row.teacher_id, row.course_id, row.course_type, date, time, row.duration, row.meeting_link, row.id, req.user.id]);
    await tell([row.student_id], "Campus 95: replacement class", `A replacement class is on ${date} at ${time} (Pakistan time).`);
    res.status(201).json({ message: "Replacement class scheduled." });
  }));

  // Recurring schedule band karna: aage ki pending classes hat jati hain, history rehti hai.
  app.post("/api/x/classes/:id/stop", only("admin"), run(async (req, res) => {
    const row = await load(req, res);
    if (!row) return;
    if (!row.plan_id) return bad(res, "This is not a recurring class.");
    await query("UPDATE class_plans SET active = 0 WHERE id = ?", [row.plan_id]);
    const result = await query("DELETE FROM class_sessions WHERE plan_id = ? AND status = 'Pending' AND session_date >= ?",
      [row.plan_id, today()]);
    res.json({ message: `Schedule stopped. ${result.affectedRows} upcoming class(es) removed.` });
  }));
};
module.exports.report = report;
