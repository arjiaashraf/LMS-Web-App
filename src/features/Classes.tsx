import { useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import * as XLSX from "xlsx";
import { api, btn, btnLight, Card, Empty, field, Label, Page, pkToDate, Problem, run, useData } from "./shared";

type Session = {
  id: number | string; source?: "online"; schedule_id?: number; teacher_id: number; plan_id: number | null; student_id: number; student_name: string; teacher_name: string;
  course_title: string; course_type: "islamic" | "subject"; session_date: string; start_time: string; duration: number;
  meeting_link: string | null; status: string; actual_minutes: number | null; lesson: string | null;
  progress: string | null; homework: string | null; remarks: string | null; replacement_of: number | null;
};
type Report = Record<"scheduled" | "completed" | "studentAbsent" | "teacherAbsent" | "cancelled" | "pending" |
  "replacement" | "scheduledMinutes" | "actualMinutes" | "averageMinutes" | "attendance", number>;
type Options = {
  courses: { id: number; title: string; type: "islamic" | "subject" }[];
  students: { id: number; name: string; email?: string; course_id?: number }[];
  teachers: { id: number; name: string }[];
};

const today = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
const hours = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
const statusLabel: Record<string, string> = { Pending: "Pending", Completed: "Present", "Student Absent": "Student Absent", "Teacher Absent": "Teacher Absent", Cancelled: "Cancelled", Holiday: "Holiday" };
const statusColor: Record<string, string> = { Pending: "text-slate-500", Completed: "text-emerald-700", "Student Absent": "text-red-600", "Teacher Absent": "text-orange-600", Cancelled: "text-slate-400", Holiday: "text-blue-700" };
const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
const nice = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const localTime = (s: Session) => pkToDate(s.session_date, s.start_time).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" });

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/50 p-4">
      <div className="mx-auto max-w-xl space-y-3 rounded-2xl bg-white p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold text-[#002855]">{title}</h2>
          <button type="button" className={btnLight} onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Mahine ka calendar, hafta Monday se.
function monthCells(month: string) {
  const [y, m] = month.split("-").map(Number);
  const blanks = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [...Array<string>(blanks).fill(""), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
}
const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};
const monthName = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

type Preset = { studentId?: number; date?: string };

function Scheduler({ isAdmin, preset, month, onClose, onSaved }: { isAdmin: boolean; preset: Preset; month: string; onClose: () => void; onSaved: () => void }) {
  const { data, error } = useData<Options>("/api/x/classes/options", { courses: [], students: [], teachers: [] });
  const [form, setForm] = useState({ course_id: "", teacher_id: "", end_date: "", start_time: "", duration: "30", meeting_link: "", start_date: today() });
  const [mode, setMode] = useState<"dates" | "month" | "recurring">("dates");
  const [dates, setDates] = useState<string[]>(preset.date ? [preset.date] : []);
  const [picking, setPicking] = useState(preset.date?.slice(0, 7) ?? month);
  const [wholeMonth, setWholeMonth] = useState(month);
  const [days, setDays] = useState([1, 2, 3, 4, 5]);
  const [chosen, setChosen] = useState<number[]>(preset.studentId ? [preset.studentId] : []);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((old) => ({ ...old, [key]: e.target.value }));

  const everyone = [...new Map(data.students.map((s) => [s.id, s])).values()];
  const students = isAdmin || preset.studentId ? everyone : everyone.filter((s) => data.students.some((x) => x.id === s.id && String(x.course_id) === form.course_id));
  const shown = preset.studentId ? everyone.filter((s) => s.id === preset.studentId)
    : students.filter((s) => `${s.name} ${s.email ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  const courses = isAdmin || !preset.studentId ? data.courses
    : data.courses.filter((c) => data.students.some((s) => s.id === preset.studentId && s.course_id === c.id));
  const monthStart = `${wholeMonth}-01`;
  const monthEnd = monthCells(wholeMonth).slice(-1)[0];
  const ready = form.course_id && (!isAdmin || form.teacher_id) && chosen.length && form.start_time &&
    (mode === "dates" ? dates.length > 0 : mode === "month" ? days.length > 0 : Boolean(form.start_date && form.end_date && days.length));

  const save = () => {
    const body = { ...form, days, student_ids: chosen, mode: mode === "dates" ? "dates" : "recurring", dates } as Record<string, unknown>;
    if (mode === "month") Object.assign(body, { start_date: monthStart < today() && wholeMonth === today().slice(0, 7) ? today() : monthStart, end_date: monthEnd });
    return api("/api/x/classes", "POST", body);
  };

  return (
    <Modal title="Schedule classes" onClose={onClose}>
      <Problem text={error} />
      <Label text="Course">
        <select className={field} value={form.course_id} onChange={(e) => { setForm((old) => ({ ...old, course_id: e.target.value })); if (!preset.studentId && !isAdmin) setChosen([]); }}>
          <option value="">Select a course</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.type === "islamic" ? "Islamic" : "Subject"})</option>)}
        </select>
      </Label>
      {isAdmin && (
        <Label text="Teacher">
          <select className={field} value={form.teacher_id} onChange={set("teacher_id")}>
            <option value="">Select a teacher</option>
            {data.teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Label>
      )}
      <div>
        <p className="text-sm font-semibold text-[#002855]">{preset.studentId ? "Student" : `Students (${chosen.length} selected)`}</p>
        {isAdmin && !preset.studentId && <input className={field} placeholder="Search student" value={search} onChange={(e) => setSearch(e.target.value)} />}
        <div className="mt-1 max-h-32 overflow-y-auto rounded-lg border p-2">
          {shown.length === 0 && <p className="text-xs text-slate-500">{isAdmin ? "No students found." : "Select a course to see your students."}</p>}
          {shown.map((s) => (
            <label key={s.id} className="flex items-center gap-2 py-1 text-sm">
              <input type="checkbox" checked={chosen.includes(s.id)} disabled={Boolean(preset.studentId)}
                onChange={(e) => setChosen(e.target.checked ? [...chosen, s.id] : chosen.filter((id) => id !== s.id))} />
              {s.name} <span className="text-xs text-slate-400">{s.email}</span>
            </label>
          ))}
        </div>
      </div>
      <Label text="How many classes?">
        <select className={field} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
          <option value="dates">Pick days (1 day, 5 days, any)</option>
          <option value="month">Whole month</option>
          <option value="recurring">Every week until an end date</option>
        </select>
      </Label>
      {mode === "dates" && (
        <div className="rounded-xl border p-3">
          <div className="flex items-center justify-between">
            <button type="button" aria-label="Previous month" className={btnLight} onClick={() => setPicking(shiftMonth(picking, -1))}><ChevronLeft size={16} /></button>
            <p className="text-sm font-semibold">{monthName(picking)} · {dates.length} day(s) picked</p>
            <button type="button" aria-label="Next month" className={btnLight} onClick={() => setPicking(shiftMonth(picking, 1))}><ChevronRight size={16} /></button>
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs">
            {WEEKDAYS.map((d) => <span key={d} className="font-semibold text-slate-500">{d}</span>)}
            {monthCells(picking).map((date, i) => date ? (
              <button key={date} type="button" aria-pressed={dates.includes(date)}
                onClick={() => setDates(dates.includes(date) ? dates.filter((d) => d !== date) : [...dates, date])}
                className={`rounded-lg py-1.5 ${dates.includes(date) ? "bg-[#002855] font-bold text-white" : "hover:bg-blue-50"}`}>{Number(date.slice(8))}</button>
            ) : <span key={`x${i}`} />)}
          </div>
        </div>
      )}
      {mode === "month" && <Label text="Month"><input type="month" className={field} value={wholeMonth} onChange={(e) => e.target.value && setWholeMonth(e.target.value)} /></Label>}
      {mode !== "dates" && (
        <div className="flex flex-wrap gap-3 text-sm">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name, i) => (
            <label key={name} className="flex items-center gap-1">
              <input type="checkbox" checked={days.includes(i)} onChange={(e) => setDays(e.target.checked ? [...days, i] : days.filter((d) => d !== i))} />{name}
            </label>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        {mode === "recurring" && <Label text="Start date"><input type="date" className={field} value={form.start_date} onChange={set("start_date")} /></Label>}
        {mode === "recurring" && <Label text="End date"><input type="date" min={form.start_date} className={field} value={form.end_date} onChange={set("end_date")} /></Label>}
        <Label text="Start time (Pakistan)"><input type="time" className={field} value={form.start_time} onChange={set("start_time")} /></Label>
        <Label text="Duration (minutes)"><input type="number" min="10" max="240" className={field} value={form.duration} onChange={set("duration")} /></Label>
      </div>
      <Label text="Class link (Zoom / Teams / Meet)"><input type="url" placeholder="https://" className={field} value={form.meeting_link} onChange={set("meeting_link")} /></Label>
      <button type="button" className={btn} disabled={!ready || busy}
        onClick={() => {
          setBusy(true);
          void run(save, () => { onSaved(); onClose(); }).finally(() => setBusy(false));
        }}>
        {busy ? "Saving..." : "Schedule"}
      </button>
    </Modal>
  );
}

function Editor({ session, isAdmin, onClose, onSaved }: { session: Session; isAdmin: boolean; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    status: session.status, actual_minutes: String(session.actual_minutes ?? session.duration), lesson: session.lesson ?? "",
    progress: session.progress ?? "", homework: session.homework ?? "", remarks: session.remarks ?? "",
    session_date: session.session_date, start_time: session.start_time.slice(0, 5), duration: String(session.duration),
    meeting_link: session.meeting_link ?? "",
  });
  const [extra, setExtra] = useState({ session_date: "", start_time: session.start_time.slice(0, 5) });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((old) => ({ ...old, [key]: e.target.value }));
  const done = () => { onSaved(); onClose(); };
  const online = session.source === "online";
  const statuses = Object.entries(statusLabel).filter(([value]) => !online || ["Pending", "Completed", "Student Absent", "Holiday"].includes(value));
  const save = () => {
    if (online) return api(`/api/x/classes/online/${session.schedule_id}/${session.student_id}`, "PUT", form);
    const { session_date, start_time, duration, meeting_link, ...record } = form;
    const body = { ...record, actual_minutes: form.status === "Completed" ? form.actual_minutes : "" };
    return api(`/api/x/classes/${session.id}`, "PUT", isAdmin ? { ...body, session_date, start_time, duration, meeting_link } : body);
  };

  return (
    <Modal title={`${session.student_name} · ${nice(session.session_date)}`} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <Label text="Attendance">
          <select className={field} value={form.status} onChange={set("status")}>
            {statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Label>
        {form.status === "Completed" && <Label text="Actual duration (minutes)"><input type="number" min="1" className={field} value={form.actual_minutes} onChange={set("actual_minutes")} /></Label>}
      </div>
      <Label text="Lesson / topic covered"><input className={field} value={form.lesson} onChange={set("lesson")} /></Label>
      {!online && <>
        <Label text="Lesson progress"><input className={field} value={form.progress} onChange={set("progress")} /></Label>
        <Label text="Homework"><textarea rows={2} className={field} value={form.homework} onChange={set("homework")} /></Label>
        <Label text="Remarks"><textarea rows={2} className={field} value={form.remarks} onChange={set("remarks")} /></Label>
        {isAdmin && (
          <div className="grid grid-cols-2 gap-3 border-t pt-3">
            <Label text="Date"><input type="date" className={field} value={form.session_date} onChange={set("session_date")} /></Label>
            <Label text="Time (Pakistan)"><input type="time" className={field} value={form.start_time} onChange={set("start_time")} /></Label>
            <Label text="Duration (minutes)"><input type="number" className={field} value={form.duration} onChange={set("duration")} /></Label>
            <Label text="Class link"><input type="url" className={field} value={form.meeting_link} onChange={set("meeting_link")} /></Label>
          </div>
        )}
      </>}
      <button type="button" className={btn} onClick={() => void run(save, done)}>Save</button>
      {!online && <div className="space-y-2 border-t pt-3">
        <p className="text-sm font-semibold text-[#002855]">Replacement class</p>
        <div className="flex flex-wrap gap-2">
          <input aria-label="Replacement date" type="date" min={today()} className={`${field} !w-auto`} value={extra.session_date} onChange={(e) => setExtra({ ...extra, session_date: e.target.value })} />
          <input aria-label="Replacement time" type="time" className={`${field} !w-auto`} value={extra.start_time} onChange={(e) => setExtra({ ...extra, start_time: e.target.value })} />
          <button type="button" className={btnLight} disabled={!extra.session_date}
            onClick={() => void run(() => api(`/api/x/classes/${session.id}/replacement`, "POST", extra), done)}>Schedule replacement</button>
        </div>
      </div>}
      {isAdmin && session.plan_id && (
        <button type="button" className={btnLight}
          onClick={() => { if (window.confirm("Stop this weekly schedule? Upcoming pending classes will be removed.")) void run(() => api(`/api/x/classes/${session.id}/stop`, "POST"), done); }}>
          Stop weekly schedule
        </button>
      )}
    </Modal>
  );
}

type Who = { id: number; name: string };
const minutesDone = (list: Session[]) => list.reduce((sum, s) => sum + (s.status === "Completed" ? Number(s.actual_minutes || 0) : 0), 0);

export default function Classes() {
  const role = JSON.parse(localStorage.getItem("user") || "{}").role;
  const isAdmin = role === "admin";
  const isStudent = role === "student";
  const [month, setMonth] = useState(today().slice(0, 7));
  const [type, setType] = useState("");
  const [who, setWho] = useState({ teacher_id: "", course_id: "" });
  const [student, setStudent] = useState<Who | null>(null);
  const [search, setSearch] = useState("");
  const [scheduling, setScheduling] = useState<Preset | null>(null);
  const [open, setOpen] = useState<Session | null>(null);
  const query = new URLSearchParams({ month, type, ...who, student_id: student ? String(student.id) : "" }).toString();
  const { data, error, reload } = useData<{ sessions: Session[]; report: Report | null }>(`/api/x/classes?${query}`, { sessions: [], report: null });
  const options = useData<Options>(isStudent ? "" : "/api/x/classes/options", { courses: [], students: [], teachers: [] });
  const r = data.report;
  const sheet = isStudent || student !== null;
  // Naya data aane tak pichle student ki classes na dikhen.
  const rows = student ? data.sessions.filter((s) => s.student_id === student.id) : data.sessions;

  // Har student ka apna record: jis ki class is mahine nahi, wo bhi list mein rehta hai.
  const people = new Map<number, Who & { list: Session[] }>();
  if (!who.teacher_id && !who.course_id && !type) for (const s of options.data.students) people.set(s.id, { id: s.id, name: s.name, list: [] });
  for (const s of data.sessions) {
    if (!people.has(s.student_id)) people.set(s.student_id, { id: s.student_id, name: s.student_name, list: [] });
    people.get(s.student_id)!.list.push(s);
  }
  const listed = [...people.values()]
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => Number(b.list.length > 0) - Number(a.list.length > 0) || a.name.localeCompare(b.name));

  const exportExcel = () => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows.map((s) => ({
      Date: s.session_date, Day: day(s.session_date), "Time (PK)": s.start_time, Type: s.course_type, Course: s.course_title,
      Student: s.student_name, Teacher: s.teacher_name, Attendance: statusLabel[s.status], "Scheduled min": s.duration,
      "Actual min": s.actual_minutes, Lesson: s.lesson, Progress: s.progress, Homework: s.homework, Remarks: s.remarks,
      Replacement: s.replacement_of ? "Yes" : "",
    }))), "Classes");
    if (r) XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([r]), "Summary");
    XLSX.writeFile(book, `${(student?.name ?? "class").replace(/[^\p{L}\p{N}]+/gu, "-")}-report-${month}.xlsx`);
  };

  const cards: [string, string | number, string][] = r ? [
    ["Scheduled", r.scheduled, "bg-blue-50"], ["Attended", r.completed, "bg-emerald-50"], ["Absent", r.studentAbsent, "bg-red-50"],
    ["Teacher absent", r.teacherAbsent, "bg-orange-50"], ["Cancelled", r.cancelled, "bg-slate-100"], ["Pending", r.pending, "bg-slate-50"],
    ["Replacement", r.replacement, "bg-violet-50"], ["Scheduled time", hours(r.scheduledMinutes), "bg-blue-50"],
    ["Completed time", hours(r.actualMinutes), "bg-emerald-50"], ["Average per class", hours(r.averageMinutes), "bg-emerald-50"],
    ["Attendance", `${r.attendance}%`, "bg-blue-50"],
  ] : [];

  return (
    <Page title={isStudent ? "My Monthly Progress" : "Class Schedule"}
      note={isStudent ? "Your classes and lessons. Times are shown in your own timezone." : student ? `${student.name}: monthly timetable and progress sheet.` : "Open a student to see that student's own classes."}
      action={!isStudent && <button type="button" className={`${btn} print:hidden`} onClick={() => setScheduling(student ? { studentId: student.id } : {})}>{student ? `Schedule for ${student.name}` : "Schedule classes"}</button>}>
      {student && (
        <button type="button" className={`${btnLight} inline-flex items-center gap-1 print:hidden`} onClick={() => setStudent(null)}><ArrowLeft size={15} /> All students</button>
      )}
      <div className="flex flex-wrap items-end gap-3 print:hidden">
        <Label text="Month"><input type="month" className={field} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></Label>
        {[["", "All courses"], ["islamic", "Islamic"], ["subject", "Subject"]].map(([value, label]) => (
          <button key={value} type="button" className={type === value ? btn : btnLight} onClick={() => setType(value)}>{label}</button>
        ))}
        {isAdmin && (
          <Label text="Teacher">
            <select className={field} value={who.teacher_id} onChange={(e) => setWho({ ...who, teacher_id: e.target.value })}>
              <option value="">All teachers</option>
              {options.data.teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Label>
        )}
        {!isStudent && (
          <Label text="Course">
            <select className={field} value={who.course_id} onChange={(e) => setWho({ ...who, course_id: e.target.value })}>
              <option value="">All courses</option>
              {options.data.courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </Label>
        )}
      </div>
      <Problem text={error} />

      {!sheet && (
        <Card title={`Students (${listed.length})`}>
          <input className={`${field} mb-3 max-w-sm`} placeholder="Search student name" value={search} onChange={(e) => setSearch(e.target.value)} />
          {listed.length === 0 && <Empty text="No students found." />}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {listed.map((p) => (
              <button key={p.id} type="button" onClick={() => setStudent({ id: p.id, name: p.name })}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#002855] hover:shadow-md">
                <span className="block font-bold text-[#002855]">{p.name}</span>
                <span className="block text-xs text-slate-500">{p.list.length ? `Teacher: ${[...new Set(p.list.map((s) => s.teacher_name))].join(", ")}` : "No classes this month"}</span>
                {p.list.length > 0 && (
                  <span className="mt-2 flex flex-wrap gap-x-3 text-xs">
                    <span>Scheduled <b>{p.list.filter((s) => s.status !== "Holiday").length}</b></span>
                    <span className="text-emerald-700">Attended <b>{p.list.filter((s) => s.status === "Completed").length}</b></span>
                    <span className="text-red-600">Absent <b>{p.list.filter((s) => s.status === "Student Absent").length}</b></span>
                    <span>Time <b>{hours(minutesDone(p.list))}</b></span>
                  </span>
                )}
              </button>
            ))}
          </div>
        </Card>
      )}

      {sheet && r && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {cards.map(([label, value, color]) => (
            <div key={label} className={`rounded-xl p-3 ${color}`}><p className="text-xs text-slate-500">{label}</p><p className="text-xl font-extrabold text-[#002855]">{value}</p></div>
          ))}
        </div>
      )}

      {sheet && (
        <Card title={`Timetable, ${monthName(month)}`}>
          <div className="overflow-x-auto">
            <div className="grid min-w-[640px] grid-cols-7 gap-1">
              {WEEKDAYS.map((d) => <span key={d} className="text-center text-xs font-semibold text-slate-500">{d}</span>)}
              {monthCells(month).map((date, i) => date ? (
                <div key={date} className={`min-h-20 rounded-lg border p-1 ${date === today() ? "border-[#002855] bg-blue-50/50" : "border-slate-200"}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">{Number(date.slice(8))}</span>
                    {!isStudent && date >= today() && (
                      <button type="button" aria-label={`Add class on ${nice(date)}`} className="px-1 text-sm text-slate-400 hover:text-[#002855] print:hidden"
                        onClick={() => setScheduling({ studentId: student!.id, date })}>+</button>
                    )}
                  </div>
                  {rows.filter((s) => s.session_date === date).map((s) => (
                    <button key={s.id} type="button" disabled={isStudent} onClick={() => setOpen(s)}
                      className={`mt-1 block w-full rounded-md bg-slate-100 px-1 py-0.5 text-left text-[11px] leading-tight ${statusColor[s.status]}`}>
                      <b>{s.start_time.slice(0, 5)}</b> {s.course_title}<br />{statusLabel[s.status]}
                    </button>
                  ))}
                </div>
              ) : <span key={`x${i}`} />)}
            </div>
          </div>
        </Card>
      )}

      {sheet && (
        <Card title="Progress sheet">
          <div className="mb-3 flex gap-2 print:hidden">
            <button type="button" className={btnLight} disabled={!rows.length} onClick={exportExcel}>Download Excel</button>
            <button type="button" className={btnLight} onClick={() => window.print()}>Print / PDF</button>
          </div>
          {rows.length === 0 ? <Empty text="No classes in this month." /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b text-xs text-slate-500">
                  {["Date", "Time", "Course", "Teacher", "Attendance", "Duration", "Lesson / topic", "Homework & remarks", ""].map((h) => <th key={h} className="px-2 py-2">{h}</th>)}
                </tr></thead>
                <tbody>
                  {rows.map((s) => (
                    <tr key={s.id} className="border-b align-top">
                      <td className="px-2 py-2 whitespace-nowrap">{nice(s.session_date)}<br /><span className="text-xs text-slate-500">{day(s.session_date)}</span></td>
                      <td className="px-2 py-2 whitespace-nowrap">{isStudent ? localTime(s) : `${s.start_time.slice(0, 5)} PKT`}</td>
                      <td className="px-2 py-2">{s.course_title}</td>
                      <td className="px-2 py-2">{s.teacher_name}</td>
                      <td className={`px-2 py-2 font-semibold ${statusColor[s.status]}`}>{statusLabel[s.status]}{s.replacement_of ? <span className="block text-xs font-normal text-violet-600">Replacement</span> : null}</td>
                      <td className="px-2 py-2 whitespace-nowrap">{s.status === "Completed" ? `${s.actual_minutes} of ${s.duration} min` : `${s.duration} min`}</td>
                      <td className="px-2 py-2">{s.lesson}{s.progress && <span className="block text-xs text-slate-500">{s.progress}</span>}</td>
                      <td className="px-2 py-2 text-xs">{[s.homework, s.remarks].filter(Boolean).join(" · ")}</td>
                      <td className="px-2 py-2 whitespace-nowrap print:hidden">
                        {s.meeting_link && s.status === "Pending" && <a className="mr-2 text-blue-700 underline" href={s.meeting_link} target="_blank" rel="noreferrer">Join</a>}
                        {!isStudent && <button type="button" className={btnLight} onClick={() => setOpen(s)}>Update</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {scheduling && <Scheduler isAdmin={isAdmin} preset={scheduling} month={month} onClose={() => setScheduling(null)} onSaved={reload} />}
      {open && <Editor session={open} isAdmin={isAdmin} onClose={() => setOpen(null)} onSaved={reload} />}
    </Page>
  );
}
