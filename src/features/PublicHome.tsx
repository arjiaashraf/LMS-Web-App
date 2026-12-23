import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { viewerZone } from "../utils/localTime";
import { api, btn, field, Label, localToPk, Problem, useData } from "./shared";

type Course = { id: number; title: string; description: string | null; fee: string | null; level: string | null; duration: string | null };

const blank = { name: "", email: "", phone: "", age: "", country: "", course: "", date: "", time: "", heard: "", message: "" };

export default function PublicHome() {
  const { data: courses, error: coursesError } = useData<Course[]>("/api/public/courses", []);
  const [form, setForm] = useState(blank);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");

  const set = (key: keyof typeof blank) => (e: { target: { value: string } }) =>
    setForm((old) => ({ ...old, [key]: e.target.value }));

  const pk = form.date && form.time ? localToPk(form.date, form.time) : null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!pk) return;
    setBusy(true);
    setError("");
    const course = courses.find((c) => String(c.id) === form.course);
    try {
      const result = await api("/api/public/trial", "POST", {
        name: form.name, email: form.email, phone: form.phone, age: form.age, country: form.country,
        course_id: course?.id, course_title: course?.title ?? form.course,
        preferred_date: pk.date, preferred_time: pk.time, timezone: viewerZone(),
        heard_from: form.heard, message: form.message, consent,
      });
      setDone(result.message || "Shukriya!");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Server error.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="c95-app min-h-screen">
      <div className="c95-sidebar text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4">
          <div className="rounded-xl bg-white px-3 py-1.5">
            <img src="/campus95-logo.png" alt="Campus 95 - Success Ahead" className="h-10 w-auto" />
          </div>
          <Link to="/login" className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold hover:bg-white/10">
            Login
          </Link>
        </div>
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8">
          <h1 className="max-w-2xl text-4xl font-black leading-tight sm:text-5xl">Live online classes, one to one.</h1>
          <p className="mt-3 max-w-xl text-slate-300">
            3 din ka free trial lein. Apne time par din aur waqt chunein, teacher hum lagayenge.
          </p>
          <a href="#trial" className="mt-6 inline-block rounded-lg bg-[#f97316] px-5 py-3 font-bold text-[#1a0d02]">
            Free trial book karein
          </a>
        </div>
      </div>

      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1.2fr_1fr]">
        <section>
          <h2 className="mb-4 text-2xl font-bold text-[#002855]">Courses</h2>
          <Problem text={coursesError} />
          {!coursesError && courses.length === 0 && <p className="text-sm text-slate-500">Courses jald aa rahe hain.</p>}
          <ul className="divide-y border-y bg-white">
            {courses.map((c) => (
              <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-4">
                <div className="min-w-0">
                  <h3 className="font-bold text-[#002855]">{c.title}</h3>
                  <p className="max-w-md text-sm text-slate-500">{c.description}</p>
                  <p className="mt-1 text-xs text-slate-500">{[c.level, c.duration].filter(Boolean).join(" · ")}</p>
                </div>
                <div className="text-right">
                  {Number(c.fee) > 0 && <p className="font-bold">Fee ${Number(c.fee)}</p>}
                  <a href="#trial" onClick={() => setForm((old) => ({ ...old, course: String(c.id) }))}
                     className="text-sm font-semibold text-orange-600">Trial lein</a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="trial" className="h-fit rounded-2xl border bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-bold text-[#002855]">Free trial (3 din)</h2>
          {done ? (
            <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-4 text-emerald-800">{done}</p>
          ) : (
            <form onSubmit={submit} className="mt-4 space-y-3">
              <Problem text={error} />
              <Label text="Student ka naam"><input required className={field} value={form.name} onChange={set("name")} /></Label>
              <div className="grid grid-cols-2 gap-3">
                <Label text="Age"><input type="number" min="3" max="99" className={field} value={form.age} onChange={set("age")} /></Label>
                <Label text="Country"><input className={field} value={form.country} onChange={set("country")} /></Label>
              </div>
              <Label text="WhatsApp number (country code ke sath)">
                <input required type="tel" placeholder="+447700900123" className={field} value={form.phone} onChange={set("phone")} />
              </Label>
              <Label text="Email"><input required type="email" className={field} value={form.email} onChange={set("email")} /></Label>
              <Label text="Course">
                <select required className={field} value={form.course} onChange={set("course")}>
                  <option value="">Course chunein</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </Label>
              <div className="grid grid-cols-2 gap-3">
                <Label text="Pehli class ki date">
                  <input required type="date" min={new Date().toLocaleDateString("en-CA")} className={field} value={form.date} onChange={set("date")} />
                </Label>
                <Label text="Aap ka time"><input required type="time" className={field} value={form.time} onChange={set("time")} /></Label>
              </div>
              <p className="text-xs text-slate-500">
                Time aap ke timezone ({viewerZone()}) mein hai.{pk && ` Pakistan mein: ${pk.date}, ${pk.time}.`}
              </p>
              <Label text="Aap ne hamare baare mein kahan se suna? (optional)">
                <input className={field} value={form.heard} onChange={set("heard")} />
              </Label>
              <Label text="Koi sawal? (optional)">
                <textarea rows={2} maxLength={500} className={field} value={form.message} onChange={set("message")} />
              </Label>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                Campus 95 mujh se courses ke baare mein rabta kar sakta hai.
              </label>
              <button disabled={busy || !consent} className={`${btn} w-full`}>{busy ? "Bhej rahe hain..." : "Trial book karein"}</button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
