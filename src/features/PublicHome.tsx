import { useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import SiteLayout, { PageHead } from "../site/SiteLayout";
import { Faq } from "../site/blocks";
import { FAQ, img } from "../site/content";
import Photo from "../site/Photo";
import { viewerZone } from "../utils/localTime";
import { api, btn, field, Label, localToPk, Problem, useData } from "./shared";

type Course = { id: number; title: string; description: string | null; level: string | null; duration: string | null };

const blank = { name: "", grade: "", gender: "", state: "", city: "", parent: "", studentEmail: "", studentPhone: "", email: "", phone: "", age: "", country: "", course: "", date: "", time: "", heard: "", message: "" };

export default function PublicHome() {
  const { data: courses } = useData<Course[]>("/api/public/courses", []);
  const [params] = useSearchParams();
  const [form, setForm] = useState({ ...blank, course: params.get("course") || "" });
  const [consent, setConsent] = useState(false);
  const [adult, setAdult] = useState(false);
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
        grade: form.grade, gender: form.gender, state: form.state, city: form.city, is_adult: adult,
        parent_name: form.parent, student_email: form.studentEmail, student_phone: form.studentPhone,
      });
      setDone(result.message || "Thank you!");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Server error.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SiteLayout>
      <PageHead title="Free trial" headline="Try 3 days free" note="3 days, one to one. Pick a day and time in your own timezone and we will assign your teacher." image={img("trial-hero")} layout="timeline">
        <ol className="s-timeline">
          {["Send the form below", "We assign your teacher", "Attend 3 free days"].map((line, i) => <li key={line}><b>{i + 1}</b>{line}</li>)}
        </ol>
      </PageHead>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 lg:grid-cols-[1.4fr_1fr]">
        <section id="trial" className="h-fit rounded-md border bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-bold text-[#002855]">Free trial (3 days)</h2>
          {done ? (
            <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-4 text-emerald-800">{done}</p>
          ) : (
            <form onSubmit={submit} className="mt-4 space-y-3">
              <Problem text={error} />
              <h3 className="font-bold text-[#002855]">Student information</h3>
              <Label text="Student full name"><input required className={field} value={form.name} onChange={set("name")} /></Label>
              <div className="grid grid-cols-2 gap-3">
                <Label text="Age">
                  <input required type="number" min="3" max="99" className={field} value={form.age}
                    onChange={(e) => { set("age")(e); setAdult(Number(e.target.value) >= 18); }} />
                </Label>
                <Label text="Grade"><input required placeholder="e.g. Grade 5" className={field} value={form.grade} onChange={set("grade")} /></Label>
                <Label text="Gender">
                  <select required className={field} value={form.gender} onChange={set("gender")}>
                    <option value="">Select</option><option value="male">Male</option><option value="female">Female</option>
                  </select>
                </Label>
                <Label text="Country"><input required className={field} value={form.country} onChange={set("country")} /></Label>
                <Label text="State / Province"><input required className={field} value={form.state} onChange={set("state")} /></Label>
                <Label text="City"><input required className={field} value={form.city} onChange={set("city")} /></Label>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
                The student is an adult and will be the contact person
              </label>

              <h3 className="font-bold text-[#002855]">{adult ? "Your contact details" : "Parent / Guardian contact"}</h3>
              {!adult && <Label text="Parent / Guardian full name"><input required className={field} value={form.parent} onChange={set("parent")} /></Label>}
              <Label text={adult ? "Email" : "Parent / Guardian email"}><input required type="email" className={field} value={form.email} onChange={set("email")} /></Label>
              <Label text={`${adult ? "" : "Parent / Guardian "}WhatsApp number (with country code)`}>
                <input required type="tel" placeholder="+447700900123" className={field} value={form.phone} onChange={set("phone")} />
              </Label>
              {!adult && (
                <div className="grid grid-cols-2 gap-3">
                  <Label text="Student email (optional)"><input type="email" className={field} value={form.studentEmail} onChange={set("studentEmail")} /></Label>
                  <Label text="Student WhatsApp (optional)"><input type="tel" className={field} value={form.studentPhone} onChange={set("studentPhone")} /></Label>
                </div>
              )}
              <Label text="Course">
                <select required className={field} value={form.course} onChange={set("course")}>
                  <option value="">Select a course</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </Label>
              <div className="grid grid-cols-2 gap-3">
                <Label text="First class date">
                  <input required type="date" min={new Date().toLocaleDateString("en-CA")} className={field} value={form.date} onChange={set("date")} />
                </Label>
                <Label text="Your time"><input required type="time" className={field} value={form.time} onChange={set("time")} /></Label>
              </div>
              <p className="text-xs text-slate-500">
                Time is in your timezone ({viewerZone()}).{pk && ` In Pakistan: ${pk.date}, ${pk.time}.`}
              </p>
              <Label text="How did you hear about us? (optional)">
                <input className={field} value={form.heard} onChange={set("heard")} />
              </Label>
              <Label text="Any questions? (optional)">
                <textarea rows={2} maxLength={500} className={field} value={form.message} onChange={set("message")} />
              </Label>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                Campus 95 may contact me about its courses.
              </label>
              <button disabled={busy || !consent} className={`${btn} w-full`}>{busy ? "Sending..." : "Book trial"}</button>
            </form>
          )}
        </section>
        <aside className="h-fit space-y-4 lg:sticky lg:top-28">
          <div className="rounded-md bg-[#f4f2ee] p-6">
            <Photo src={img("trial-book")} alt="Booking a trial class" className="aspect-[16/10] w-full" />
            <h2 className="mt-3 text-2xl font-extrabold text-[#002855]">After you send this form</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>We assign a teacher for your course.</li>
              <li>The class link is sent to the parent or contact person.</li>
              <li>You attend 3 days free.</li>
            </ol>
          </div>
          <div className="rounded-md bg-[#f4f2ee] p-6">
            <h2 className="text-2xl font-extrabold text-[#002855]">Keep ready for class</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>A phone, tablet or computer with internet</li>
              <li>Headphones, in a quiet place</li>
              <li>A notebook, or your Qaida for Quran classes</li>
            </ul>
          </div>
        </aside>
      </div>
      <Faq items={FAQ.slice(0, 4)} />
    </SiteLayout>
  );
}
