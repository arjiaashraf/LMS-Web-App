import { useState } from "react";
import { api, btn, btnLight, Card, download, Empty, field, Label, Page, Problem, run, useData } from "./shared";

type Data = {
  certificates: { id: number; issued_on: string; student_name: string; course_title: string }[];
  students?: { id: number; name: string; email: string }[];
  courses?: { id: number; title: string }[];
};

// Photo ko chota square JPG bana dete hain taake database mein halka rahe.
async function squarePhoto(file: File) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 500;
  canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 500, 500);
  return canvas.toDataURL("image/jpeg", 0.88);
}

export default function Certificates() {
  const isAdmin = JSON.parse(localStorage.getItem("user") || "{}").role === "admin";
  const { data, error, reload } = useData<Data>("/api/x/certificates", { certificates: [] });
  const [student, setStudent] = useState("");
  const [course, setCourse] = useState("");
  const [gender, setGender] = useState("");
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [regNo, setRegNo] = useState("");
  const [photo, setPhoto] = useState("");

  return (
    <Page title="Certificates" note={isAdmin ? "Quran and Islamic Studies courses only. Issue again to correct the details." : "Your course certificates."}>
      <Problem text={error} />
      {isAdmin && (
        <Card title="Issue certificate">
          <div className="flex flex-wrap items-end gap-3">
            <Label text="Student">
              <select className={field} value={student} onChange={(e) => setStudent(e.target.value)}>
                <option value="">Select a student</option>
                {data.students?.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.email})</option>)}
              </select>
            </Label>
            <Label text="Course">
              <select className={field} value={course} onChange={(e) => setCourse(e.target.value)}>
                <option value="">Select a course</option>
                {data.courses?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </Label>
            <Label text="Gender">
              <select className={field} value={gender} onChange={(e) => setGender(e.target.value)}>
                <option value="">Select</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </Label>
            <Label text="Completion date">
              <input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} />
            </Label>
            <Label text="Reg no (optional)">
              <input className={field} maxLength={30} value={regNo} onChange={(e) => setRegNo(e.target.value)} />
            </Label>
            <Label text="Student photo (optional)">
              <input type="file" accept="image/jpeg,image/png" className={field}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  setPhoto("");
                  if (file) squarePhoto(file).then(setPhoto).catch(() => alert("This photo could not be read."));
                }} />
            </Label>
            <button type="button" className={btn} disabled={!student || !course || !gender || !date}
              onClick={() => void run(() => api("/api/x/certificates", "POST",
                { student_id: student, course_id: course, gender, issued_on: date, reg_no: regNo, photo }), reload)}>
              Issue
            </button>
          </div>
          {data.courses?.length === 0 && <Empty text="No Quran or Islamic Studies course found. Set the course category to Islamic Studies." />}
        </Card>
      )}
      <Card>
        {!error && data.certificates.length === 0 && <Empty text="No certificates yet." />}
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
                  onClick={() => { if (window.confirm("Delete this certificate?")) void run(() => api(`/api/x/certificates/${c.id}`, "DELETE"), reload); }}>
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
