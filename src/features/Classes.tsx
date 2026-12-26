import { useState } from "react";
import * as XLSX from "xlsx";
import { api, btn, btnLight, Card, Empty, field, Label, Page, pkToDate, Problem, run, useData } from "./shared";

type Session = {
  id: number; plan_id: number | null; student_id: number; student_name: string; teacher_name: string;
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

function Scheduler({ isAdmin, onClose, onSaved }: { isAdmin: boolean; onClose: () => void; onSaved: () => void }) {
  const { data, error } = useData<Options>("/api/x/classes/options", { courses: [], students: [], teachers: [] });
  const [form, setForm] = useState({ course_id: "", teacher_id: "", start_date: today(), end_date: "", start_time: "", duration: "30", meeting_link: "" });
  const [mode, setMode] = useState<"recurring" | "single">("recurring");
  const [days, setDays] = useState([1, 2, 3, 4, 5]);
  const [chosen, setChosen] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((old) => ({ ...old, [key]: e.target.value }));

  // Teacher ko sirf us course ke apne students dikhte hain, sab pehle se chune hue.
  const students = isAdmin ? data.students : data.students.filter((s) => String(s.course_id) === form.course_id);
  const shown = students.filter((s) => `${s.name} ${s.email ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  const pickCourse = (id: string) => {
    setForm((old) => ({ ...old, course_id: id }));
    setMode(data.courses.find((c) => String(c.id) === id)?.type === "subject" ? "single" : "recurring");
    if (!isAdmin) setChosen(data.students.filter((s) => String(s.course_id) === id).map((s) => s.id));
  };
  const ready = form.course_id && (!isAdmin || form.teacher_id) && chosen.length && form.start_date && form.start_time &&
    (mode === "single" || (form.end_date && days.length));

  return (
    <Modal title="Schedule classes" onClose={onClose}>
      <Problem text={error} />
      <Label text="Course">
        <select className={field} value={form.course_id} onChange={(e) => pickCourse(e.target.value)}>
          <option value="">Select a course</option>
          {data.courses.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.type === "islamic" ? "Islamic" : "Subject"})</option>)}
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
        <p className="text-sm font-semibold text-[#002855]">Students ({chosen.length} selected)</p>
        {isAdmin && <input className={field} placeholder="Search student" value={search} onChange={(e) => setSearch(e.target.value)} />}
        <div className="mt-1 max-h-40 overflow-y-auto rounded-lg border p-2">
          {shown.length === 0 && <p className="text-xs text-slate-500">{isAdmin ? "No students found." : "Select a course to see your students."}</p>}
          {shown.map((s) => (
            <label key={s.id} className="flex items-center gap-2 py-1 text-sm">
              <input type="checkbox" checked={chosen.includes(s.id)}
                onChange={(e) => setChosen(e.target.checked ? [...chosen, s.id] : chosen.filter((id) => id !== s.id))} />
              {s.name} <span className="text-xs text-slate-400">{s.email}</span>
            </label>
          ))}
        </div>
      </div>
      <Label text="Schedule type">
        <select className={field} value={mode} onChange={(e) => setMode(e.target.value as "recurring" | "single")}>
          <option value="recurring">Repeats every week (Islamic courses)</option>
          <option value="single">One class only (Subject classes)</option>
        </select>
      </Label>
      {mode === "recurring" && (
        <div className="flex flex-wrap gap-3 text-sm">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name, i) => (
            <label key={name} className="flex items-center gap-1">
              <input type="checkbox" checked={days.includes(i)} onChange={(e) => setDays(e.target.checked ? [...days, i] : days.filter((d) => d !== i))} />{name}
            </label>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Label text={mode === "single" ? "Class date" : "Start date"}><input type="date" className={field} value={form.start_date} onChange={set("start_date")} /></Label>
        {mode === "recurring" && <Label text="End date"><input type="date" min={form.start_date} className={field} value={form.end_date} onChange={set("end_date")} /></Label>}
        <Label text="Start time (Pakistan)"><input type="time" className={field} value={form.start_time} onChange={set("start_time")} /></Label>
        <Label text="Duration (minutes)"><input type="number" min="10" max="240" className={field} value={form.duration} onChange={set("duration")} /></Label>
      </div>
      <Label text="Class link (Zoom / Teams / Meet)"><input type="url" placeholder="https://" className={field} value={form.meeting_link} onChange={set("meeting_link")} /></Label>
      <button type="button" className={btn} disabled={!ready || busy}
        onClick={() => {
          setBusy(true);
          void run(() => api("/api/x/classes", "POST", { ...form, mode, days, student_ids: chosen }), () => { onSaved(); onClose(); })
            .finally(() => setBusy(false));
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
  const save = () => {
    const { session_date, start_time, duration, meeting_link, ...record } = form;
    const body = { ...record, actual_minutes: form.status === "Completed" ? form.actual_minutes : "" };
    return api(`/api/x/classes/${session.id}`, "PUT", isAdmin ? { ...body, session_date, start_time, duration, meeting_link } : body);
  };

  return (
    <Modal title={`${session.student_name} · ${nice(session.session_date)}`} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <Label text="Attendance">
          <select className={field} value={form.status} onChange={set("status")}>
            {Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Label>
        {form.status === "Completed" && <Label text="Actual duration (minutes)"><input type="number" min="1" className={field} value={form.actual_minutes} onChange={set("actual_minutes")} /></Label>}
      </div>
      <Label text="Lesson / topic covered"><input className={field} value={form.lesson} onChange={set("lesson")} /></Label>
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
      <button type="button" className={btn} onClick={() => void run(save, done)}>Save</button>
      <div className="space-y-2 border-t pt-3">
        <p className="text-sm font-semibold text-[#002855]">Replacement class</p>
        <div className="flex flex-wrap gap-2">
          <input aria-label="Replacement date" type="date" min={today()} className={`${field} !w-auto`} value={extra.session_date} onChange={(e) => setExtra({ ...extra, session_date: e.target.value })} />
          <input aria-label="Replacement time" type="time" className={`${field} !w-auto`} value={extra.start_time} onChange={(e) => setExtra({ ...extra, start_time: e.target.value })} />
          <button type="button" className={btnLight} disabled={!extra.session_date}
            onClick={() => void run(() => api(`/api/x/classes/${session.id}/replacement`, "POST", extra), done)}>Schedule replacement</button>
        </div>
      </div>
      {isAdmin && session.plan_id && (
        <button type="button" className={btnLight}
          onClick={() => { if (window.confirm("Stop this weekly schedule? Upcoming pending classes will be removed.")) void run(() => api(`/api/x/classes/${session.id}/stop`, "POST"), done); }}>
          Stop weekly schedule
        </button>
      )}
    </Modal>
  );
}

export default function Classes() {
  const role = JSON.parse(localStorage.getItem("user") || "{}").role;
  const isAdmin = role === "admin";
  const isStudent = role === "student";
  const [month, setMonth] = useState(today().slice(0, 7));
  const [type, setType] = useState("");
  const [who, setWho] = useState({ student_id: "", teacher_id: "", course_id: "" });
  const [scheduling, setScheduling] = useState(false);
  const [open, setOpen] = useState<Session | null>(null);
  const query = new URLSearchParams({ month, type, ...who }).toString();
  const { data, error, reload } = useData<{ sessions: Session[]; report: Report | null }>(`/api/x/classes?${query}`, { sessions: [], report: null });
  const options = useData<Options>(isAdmin ? "/api/x/classes/options" : "", { courses: [], students: [], teachers: [] });
  const r = data.report;

  const exportExcel = () => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(data.sessions.map((s) => ({
      Date: s.session_date, Day: day(s.session_date), "Time (PK)": s.start_time, Type: s.course_type, Course: s.course_title,
      Student: s.student_name, Teacher: s.teacher_name, Attendance: statusLabel[s.status], "Scheduled min": s.duration,
      "Actual min": s.actual_minutes, Lesson: s.lesson, Progress: s.progress, Homework: s.homework, Remarks: s.remarks,
      Replacement: s.replacement_of ? "Yes" : "",
    }))), "Classes");
    if (r) XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([r]), "Summary");
    XLSX.writeFile(book, `class-report-${month}.xlsx`);
  };

  const cards: [string, string | number, string][] = r ? [
    ["Scheduled", r.scheduled, "bg-blue-50"], ["Completed", r.completed, "bg-emerald-50"], ["Student absent", r.studentAbsent, "bg-red-50"],
    ["Teacher absent", r.teacherAbsent, "bg-orange-50"], ["Cancelled", r.cancelled, "bg-slate-100"], ["Pending", r.pending, "bg-slate-50"],
    ["Replacement", r.replacement, "bg-violet-50"], ["Scheduled time", hours(r.scheduledMinutes), "bg-blue-50"],
    ["Teaching time", hours(r.actualMinutes), "bg-emerald-50"], ["Average per class", hours(r.averageMinutes), "bg-emerald-50"],
    ["Attendance", `${r.attendance}%`, "bg-blue-50"],
  ] : [];

  return (
    <Page title="Monthly Class Report" note={isStudent ? "Your classes. Times are shown in your own timezone." : "Schedule, attendance and lesson records."}
      action={!isStudent && <button type="button" className={`${btn} print:hidden`} onClick={() => setScheduling(true)}>Schedule classes</button>}>
      <div className="flex flex-wrap items-end gap-3 print:hidden">
        <Label text="Month"><input type="month" className={field} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></Label>
        {[["", "All courses"], ["islamic", "Islamic courses"], ["subject", "Subject classes"]].map(([value, label]) => (
          <button key={label} type="button" onClick={() => setType(value)} className={type === value ? btn : btnLight}>{label}</button>
        ))}
        {isAdmin && ([["student_id", "All students", options.data.students], ["teacher_id", "All teachers", options.data.teachers]] as const).map(([key, all, list]) => (
          <select key={key} aria-label={all} className={`${field} !w-auto`} value={who[key]} onChange={(e) => setWho({ ...who, [key]: e.target.value })}>
            <option value="">{all}</option>
            {list?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        ))}
        {isAdmin && (
          <select aria-label="All courses" className={`${field} !w-auto`} value={who.course_id} onChange={(e) => setWho({ ...who, course_id: e.target.value })}>
            <option value="">All course names</option>
            {options.data.courses?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        )}
      </div>
      <Problem text={error} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {cards.map(([label, value, color]) => (
          <div key={label} className={`rounded-2xl border p-3 text-center ${color}`}>
            <p className="text-xs font-semibold text-slate-600">{label}</p>
            <p className="mt-1 text-2xl font-black tabular-nums text-[#002855]">{value}</p>
          </div>
        ))}
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr>{["Date", "Time", "Course / Lesson", isStudent ? "Teacher" : "Student / Teacher", "Attendance", "Scheduled", "Actual", ""].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
            <tbody className="divide-y">
              {data.sessions.map((s) => (
                <tr key={s.id}>
                  <td className="whitespace-nowrap px-3 py-2"><p className="font-semibold">{nice(s.session_date)}</p><p className="text-xs text-slate-500">{day(s.session_date)}</p></td>
                  <td className="whitespace-nowrap px-3 py-2">{isStudent ? localTime(s) : s.start_time.slice(0, 5)}</td>
                  <td className="px-3 py-2">
                    <p>{s.course_title}{s.replacement_of ? " (replacement)" : ""}</p>
                    <p className="text-xs text-slate-500">{[s.lesson, s.progress].filter(Boolean).join(" · ")}</p>
                    {s.homework && <p className="text-xs text-slate-500">Homework: {s.homework}</p>}
                  </td>
                  <td className="px-3 py-2">{isStudent ? s.teacher_name : <><p>{s.student_name}</p><p className="text-xs text-slate-500">{s.teacher_name}</p></>}</td>
                  <td className={`whitespace-nowrap px-3 py-2 font-semibold ${statusColor[s.status]}`}>{statusLabel[s.status]}</td>
                  <td className="px-3 py-2">{s.duration} min</td>
                  <td className="px-3 py-2">{s.actual_minutes ? `${s.actual_minutes} min` : "-"}</td>
                  <td className="whitespace-nowrap px-3 py-2 print:hidden">
                    <div className="flex gap-2">
                      {s.meeting_link && s.status === "Pending" && s.session_date >= today() && (
                        <a href={s.meeting_link} target="_blank" rel="noopener noreferrer" className={btn}>Join class</a>
                      )}
                      {!isStudent && <button type="button" className={btnLight} onClick={() => setOpen(s)}>Update</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!error && data.sessions.length === 0 && <Empty text="No classes in this month." />}
        <div className="mt-4 flex justify-end gap-2 print:hidden">
          <button type="button" className={btnLight} onClick={() => window.print()}>Export PDF</button>
          <button type="button" className={btn} disabled={!data.sessions.length} onClick={exportExcel}>Export Excel</button>
        </div>
      </Card>
      {scheduling && <Scheduler isAdmin={isAdmin} onClose={() => setScheduling(false)} onSaved={reload} />}
      {open && <Editor key={open.id} session={open} isAdmin={isAdmin} onClose={() => setOpen(null)} onSaved={reload} />}
    </Page>
  );
}
