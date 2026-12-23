import { useState } from "react";
import { api, btn, btnLight, Card, download, Empty, field, Label, Page, Problem, run, useData } from "./shared";

type Data = {
  certificates: { id: number; issued_on: string; student_name: string; course_title: string }[];
  students?: { id: number; name: string; email: string }[];
  courses?: { id: number; title: string }[];
};

export default function Certificates() {
  const isAdmin = JSON.parse(localStorage.getItem("user") || "{}").role === "admin";
  const { data, error, reload } = useData<Data>("/api/x/certificates", { certificates: [] });
  const [student, setStudent] = useState("");
  const [course, setCourse] = useState("");

  return (
    <Page title="Certificates" note={isAdmin ? "Course poora hone par certificate issue karein." : "Aap ke course certificates."}>
      <Problem text={error} />
      {isAdmin && (
        <Card title="Issue certificate">
          <div className="flex flex-wrap items-end gap-3">
            <Label text="Student">
              <select className={field} value={student} onChange={(e) => setStudent(e.target.value)}>
                <option value="">Student chunein</option>
                {data.students?.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.email})</option>)}
              </select>
            </Label>
            <Label text="Course">
              <select className={field} value={course} onChange={(e) => setCourse(e.target.value)}>
                <option value="">Course chunein</option>
                {data.courses?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </Label>
            <button type="button" className={btn} disabled={!student || !course}
              onClick={() => void run(() => api("/api/x/certificates", "POST", { student_id: student, course_id: course }), reload)}>
              Issue karein
            </button>
          </div>
        </Card>
      )}
      <Card>
        {!error && data.certificates.length === 0 && <Empty text="Abhi koi certificate nahi." />}
        <ul className="divide-y">
          {data.certificates.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="flex-1">
                <p className="font-semibold">{c.course_title}</p>
                <p className="text-xs text-slate-500">{isAdmin ? `${c.student_name} · ` : ""}Issued {c.issued_on}</p>
              </div>
              <button type="button" className={btnLight} onClick={() => void download(`/api/x/certificates/${c.id}/pdf`, `certificate-${c.id}.pdf`)}>
                PDF download
              </button>
              {isAdmin && (
                <button type="button" className={btnLight}
                  onClick={() => { if (window.confirm("Certificate delete karein?")) void run(() => api(`/api/x/certificates/${c.id}`, "DELETE"), reload); }}>
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </Page>
  );
}
