import { useState } from "react";
import * as XLSX from "xlsx";
import { useTable } from "../components/useTable";
import { api, btn, btnLight, Card, Empty, field, Label, Page, pkToDate, Problem, run, useData } from "./shared";

type Trial = {
  id: number; name: string; email: string; phone: string; age: number | null; country: string | null;
  timezone: string | null; course_id: number | null; course_title: string; preferred_date: string;
  preferred_time: string; heard_from: string | null; message: string | null; consent: number; status: string;
  teacher_id: number | null; teacher_name: string | null; meeting_link: string | null; reason: string | null;
  admin_notes: string | null; follow_up: string | null; created_at: string;
  grade: string | null; gender: string | null; state: string | null; city: string | null;
  parent_name: string | null; student_email: string | null; student_phone: string | null; is_adult: number | null;
};
type Teacher = { id: number; name: string; status: string; busy: boolean };
type Batch = { id: number; timing_days: string; start_time: string; instructor_name: string };

const today = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);

function stage(t: Trial) {
  if (t.status === "New") return "New";
  if (t.status === "Joined") return "Joined";
  if (t.status === "Not joined") return "Did not join";
  const day = Math.round((Date.parse(today()) - Date.parse(t.preferred_date)) / 86400000);
  if (day < 0) return "Teacher assigned";
  return day < 3 ? "Trial running" : "Decision pending";
}

const theirTime = (t: Trial) => {
  try {
    return pkToDate(t.preferred_date, t.preferred_time).toLocaleString("en-GB", {
      dateStyle: "medium", timeStyle: "short", timeZone: t.timezone || "Asia/Karachi",
    });
  } catch {
    return "-";
  }
};

function waLink(t: Trial) {
  const lines = [
    `Dear ${t.parent_name || t.name},`,
    t.parent_name ? `Student: ${t.name}` : "",
    `Campus 95: your 3-day free trial for ${t.course_title}.`,
    t.status === "Assigned" ? `First class: ${theirTime(t)} (${t.timezone || "Pakistan"}), same time every day.` : "",
    t.status === "Assigned" && t.meeting_link ? `Link: ${t.meeting_link}` : "",
  ];
  return `https://wa.me/${t.phone.replace(/\D/g, "")}?text=${encodeURIComponent(lines.filter(Boolean).join("\n"))}`;
}

type Row = [string, string | number | null];
const Info = ({ title, rows }: { title: string; rows: Row[] }) => (
  <section className="rounded-xl border bg-slate-50 p-3">
    <h3 className="mb-2 text-sm font-bold text-[#002855]">{title}</h3>
    <dl className="space-y-1 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3">
          <dt className="text-slate-500">{label}</dt>
          <dd className="break-all text-right font-medium">{value || "-"}</dd>
        </div>
      ))}
    </dl>
  </section>
);

function Editor({ trial, onClose, onSaved }: { trial: Trial; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    preferred_date: trial.preferred_date, preferred_time: trial.preferred_time.slice(0, 5),
    teacher_id: trial.teacher_id ? String(trial.teacher_id) : "", meeting_link: trial.meeting_link ?? "",
    status: trial.status, student_email: trial.student_email ?? "", reason: trial.reason ?? "", admin_notes: trial.admin_notes ?? "", follow_up: trial.follow_up ?? "",
  });
  const [join, setJoin] = useState({ fee: "", currency: "USD", due_date: "", course_batch_id: "" });
  const free = useData<Teacher[]>(`/api/x/trials/${trial.id}/teachers`, []);
  const batches = useData<Batch[]>(`/api/course-batches/${trial.course_id ?? 0}`, []);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((old) => ({ ...old, [key]: e.target.value }));
  const save = () => api(`/api/x/trials/${trial.id}`, "PUT", form);
  const finish = () => { onSaved(); onClose(); };
  const timeChanged = form.preferred_date !== trial.preferred_date || form.preferred_time !== trial.preferred_time.slice(0, 5);

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/50 p-4">
      <div className="mx-auto max-w-2xl space-y-4 rounded-2xl bg-white p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#002855]">{trial.name}</h2>
            <p className="text-sm text-slate-500">{trial.course_title} · Student's time: {theirTime(trial)}</p>
            {trial.heard_from && <p className="text-xs text-slate-500">Heard from: {trial.heard_from}</p>}
            {trial.message && <p className="text-xs text-slate-500">Question: {trial.message}</p>}
          </div>
          <button type="button" onClick={onClose} className={btnLight}>Close</button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Info title="Student information" rows={[
            ["Full name", trial.name], ["Age", trial.age], ["Grade", trial.grade], ["Gender", trial.gender],
            ["Country", trial.country], ["State / Province", trial.state], ["City", trial.city],
            ...(trial.parent_name ? ([["Student email", trial.student_email], ["Student WhatsApp", trial.student_phone]] as Row[]) : []),
          ]} />
          <Info title={trial.parent_name ? "Parent / Guardian (primary contact)" : "Primary contact (student)"} rows={[
            ...(trial.parent_name ? ([["Full name", trial.parent_name]] as Row[]) : []),
            ["Email", trial.email], ["WhatsApp", trial.phone],
          ]} />
        </div>
        {trial.parent_name && trial.status !== "Joined" && (
          <Label text="Student login email (only if different from the parent email)">
            <input type="email" className={field} value={form.student_email} onChange={set("student_email")} />
          </Label>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Label text="Date (Pakistan)"><input type="date" className={field} value={form.preferred_date} onChange={set("preferred_date")} /></Label>
          <Label text="Time (Pakistan)"><input type="time" className={field} value={form.preferred_time} onChange={set("preferred_time")} /></Label>
          <Label text="Teacher">
            <select className={field} value={form.teacher_id} onChange={set("teacher_id")}>
              <option value="">Select a teacher</option>
              {free.data.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}{t.status !== "approved" ? " (not approved yet)" : ""}{t.busy ? " (busy at this time)" : ""}
                </option>
              ))}
            </select>
          </Label>
          <Label text="Zoom / Meet link"><input type="url" placeholder="https://" className={field} value={form.meeting_link} onChange={set("meeting_link")} /></Label>
          <Label text="Status">
            <select className={field} value={form.status} onChange={set("status")}>
              <option value="New">New</option>
              <option value="Assigned">Teacher assigned</option>
              <option value="Not joined">Did not join</option>
              {trial.status === "Joined" && <option value="Joined">Joined</option>}
            </select>
          </Label>
          <Label text="Reason for not joining">
            <select className={field} value={form.reason} onChange={set("reason")}>
              <option value="">-</option>
              <option>Fee</option><option>Timing</option><option>Teacher</option><option>No reply</option><option>Other</option>
            </select>
          </Label>
          <Label text="Follow-up date"><input type="date" className={field} value={form.follow_up} onChange={set("follow_up")} /></Label>
        </div>
        {timeChanged && <p className="text-xs text-orange-700">The time has changed. Save first to refresh which teachers are busy.</p>}
        {!free.error && free.data.length === 0 && (
          <p className="text-xs text-slate-500">No teachers found. Add a teacher on the Teachers page.</p>
        )}
        <Label text="Admin notes"><textarea rows={3} className={field} value={form.admin_notes} onChange={set("admin_notes")} /></Label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => void run(save, () => { onSaved(); if (!timeChanged) onClose(); else free.reload(); })}>Save</button>
          <a href={waLink(trial)} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#128c4a] px-4 py-2 text-sm font-semibold text-white">WhatsApp</a>
          <button type="button" className={btnLight} onClick={() => {
            if (window.confirm("This record will be permanently deleted. Continue?")) {
              void run(() => api(`/api/x/trials/${trial.id}`, "DELETE"), finish);
            }
          }}>Delete record</button>
        </div>

        {trial.status !== "Joined" && (
          <div className="space-y-3 border-t pt-4">
            <h3 className="font-bold text-[#002855]">Student agreed: give admission</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Label text="Fee"><input type="number" min="1" className={field} value={join.fee} onChange={(e) => setJoin({ ...join, fee: e.target.value })} /></Label>
              <Label text="Currency">
                <select className={field} value={join.currency} onChange={(e) => setJoin({ ...join, currency: e.target.value })}>
                  {["USD", "GBP", "EUR", "PKR", "AED", "SAR", "CAD", "AUD"].map((c) => <option key={c}>{c}</option>)}
                </select>
              </Label>
              <Label text="Due date"><input type="date" min={today()} className={field} value={join.due_date} onChange={(e) => setJoin({ ...join, due_date: e.target.value })} /></Label>
              <Label text="Batch (optional)">
                <select className={field} value={join.course_batch_id} onChange={(e) => setJoin({ ...join, course_batch_id: e.target.value })}>
                  <option value="">Later</option>
                  {batches.data.map((b) => <option key={b.id} value={b.id}>{b.timing_days} {b.start_time} · {b.instructor_name}</option>)}
                </select>
              </Label>
            </div>
            <button type="button" className={btn} disabled={!join.fee || !join.due_date}
              onClick={() => {
                if (window.confirm(`Create an account for ${trial.name} and an invoice of ${join.currency} ${join.fee}?`)) {
                  void run(() => api(`/api/x/trials/${trial.id}/join`, "POST", join), finish);
                }
              }}>
              Create account and invoice
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TrialStudents() {
  const { data, error, reload } = useData<Trial[]>("/api/x/trials", []);
  const [openId, setOpenId] = useState<number | null>(null);
  const table = useTable(data, (t) => [t.name, t.email, t.phone, t.course_title, t.country ?? ""], stage);
  const due = data.filter((t) => t.follow_up && t.follow_up <= today() && t.status !== "Joined");
  const open = data.find((t) => t.id === openId);

  const exportExcel = () => {
    const sheet = XLSX.utils.json_to_sheet(data.map((t) => ({
      Name: t.name, Age: t.age, Grade: t.grade, Gender: t.gender, Country: t.country, State: t.state, City: t.city,
      "Parent / Guardian": t.parent_name, "Primary WhatsApp": t.phone, "Primary Email": t.email,
      "Student Email": t.student_email, "Student WhatsApp": t.student_phone, Course: t.course_title,
      "Date (PK)": t.preferred_date, "Time (PK)": t.preferred_time, Timezone: t.timezone, Teacher: t.teacher_name,
      Status: stage(t), Reason: t.reason, "Follow-up": t.follow_up, Notes: t.admin_notes,
      "Heard from": t.heard_from, "Requested on": t.created_at,
    })));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Trial Students");
    XLSX.writeFile(book, "trial-students.xlsx");
  };

  return (
    <Page title="Trial Students" note="All inquiries and free trials."
      action={<button type="button" className={btn} onClick={exportExcel} disabled={!data.length}>Download Excel</button>}>
      <Problem text={error} />
      {due.length > 0 && (
        <Card title={`Follow up today (${due.length})`}>
          <div className="flex flex-wrap gap-2">
            {due.map((t) => <button key={t.id} type="button" className={btnLight} onClick={() => setOpenId(t.id)}>{t.name} · {t.follow_up}</button>)}
          </div>
        </Card>
      )}
      <Card>
        {table.bar}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr>{["Student", "Course", "Trial (PK time)", "Teacher", "Status", ""].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
            <tbody className="divide-y">
              {table.rows.map((t) => (
                <tr key={t.id}>
                  <td className="px-3 py-2"><p className="font-semibold">{t.name}</p><p className="text-xs text-slate-500">{t.country} {t.phone}</p></td>
                  <td className="px-3 py-2">{t.course_title}</td>
                  <td className="px-3 py-2">{t.preferred_date} {t.preferred_time.slice(0, 5)}</td>
                  <td className="px-3 py-2">{t.teacher_name || "-"}</td>
                  <td className="px-3 py-2">{stage(t)}</td>
                  <td className="px-3 py-2"><button type="button" className={btnLight} onClick={() => setOpenId(t.id)}>Open</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!error && data.length === 0 && <Empty text="No trial requests yet." />}
      </Card>
      {open && <Editor key={open.id} trial={open} onClose={() => setOpenId(null)} onSaved={reload} />}
    </Page>
  );
}

