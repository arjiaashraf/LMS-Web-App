import { useState } from "react";
import { api, btn, btnLight, Card, Empty, field, Label, Page, Problem, run, useData } from "./shared";

type Data = {
  courses: { id: number; title: string }[];
  materials: { id: number; title: string; url: string; note: string | null; course_title: string }[];
};

const blank = { course_id: "", title: "", url: "", note: "" };

export default function StudyMaterial() {
  const canAdd = JSON.parse(localStorage.getItem("user") || "{}").role !== "student";
  const { data, error, reload } = useData<Data>("/api/x/materials", { courses: [], materials: [] });
  const [form, setForm] = useState(blank);
  const set = (key: keyof typeof blank) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  return (
    <Page title="Study Material" note="Course ke notes, PDF aur video links.">
      <Problem text={error} />
      {canAdd && (
        <Card title="Naya material">
          <div className="grid gap-3 sm:grid-cols-2">
            <Label text="Course">
              <select className={field} value={form.course_id} onChange={set("course_id")}>
                <option value="">Course chunein</option>
                {data.courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </Label>
            <Label text="Title"><input className={field} value={form.title} onChange={set("title")} /></Label>
            <Label text="Link (Google Drive, YouTube waghera)"><input type="url" placeholder="https://" className={field} value={form.url} onChange={set("url")} /></Label>
            <Label text="Note (optional)"><input className={field} value={form.note} onChange={set("note")} /></Label>
          </div>
          <button type="button" className={`${btn} mt-3`} disabled={!form.course_id || !form.title || !form.url}
            onClick={() => void run(() => api("/api/x/materials", "POST", form), () => { setForm(blank); reload(); })}>
            Add karein
          </button>
        </Card>
      )}
      <Card>
        {!error && data.materials.length === 0 && <Empty text="Abhi koi material nahi." />}
        <ul className="divide-y">
          {data.materials.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{m.title}</p>
                <p className="text-xs text-slate-500">{m.course_title}{m.note ? ` · ${m.note}` : ""}</p>
              </div>
              <a href={m.url} target="_blank" rel="noopener noreferrer" className={btnLight}>Kholein</a>
              {canAdd && (
                <button type="button" className={btnLight}
                  onClick={() => { if (window.confirm("Delete karein?")) void run(() => api(`/api/x/materials/${m.id}`, "DELETE"), reload); }}>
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
