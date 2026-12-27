import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import SiteLayout, { PageHead } from "./SiteLayout";
import { CONTACT, TEAM, whatsappLink } from "./data";
import { ClassStages, CtaBand, Faq, Heading } from "./blocks";
import { APPROACH, VALUES } from "./content";
import { api, btn, field, Label, Problem } from "../features/shared";

const DUTIES = [
  ["Prepare the lesson", "The teacher checks where you stopped last time."],
  ["Teach and listen", "You read, solve or speak, and get corrected on the spot."],
  ["Record the class", "Attendance, lesson covered and homework go into the portal."],
];

export function Team() {
  return (
    <SiteLayout>
      <PageHead title="Our Team" note="The people behind Campus 95." image="/site/hero/study.jpg" />
      <section className="mx-auto grid max-w-6xl gap-6 px-4 s-section sm:grid-cols-2 lg:grid-cols-4">
        {TEAM.map((person) => (
          <figure key={person.name} className="s-lift overflow-hidden rounded-md bg-[#f4f2ee] text-center">
            <img src={person.photo} alt={person.name} loading="lazy" className="aspect-square w-full object-cover" />
            <figcaption className="p-5"><p className="s-display text-xl font-bold text-[#002855]">{person.name}</p><p className="font-semibold text-[#c2560c]">{person.role}</p></figcaption>
          </figure>
        ))}
      </section>
      <section className="bg-[#f4f2ee] s-section">
        <div className="mx-auto max-w-6xl px-5">
          <Heading center title="What your teacher does for every class" />
          <ol className="mt-10 grid gap-5 sm:grid-cols-3">
            {DUTIES.map(([title, body], i) => (
              <li key={title} className="rounded-md bg-white p-6">
                <span className="s-display inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#f97316] text-xl font-bold text-white">{i + 1}</span>
                <h3 className="mt-4 text-xl font-bold text-[#002855]">{title}</h3><p className="mt-1">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 s-section lg:grid-cols-2">
        <img src="/site/kid.jpg" alt="A young learner at her desk" loading="lazy" className="mx-auto max-h-[26rem] rounded-md object-cover" />
        <div>
          <Heading title="Would you like to teach with us?" note="Send us your subject, experience and the hours you are free." />
          <a href={`mailto:${CONTACT.email}?subject=Teaching%20at%20Campus%2095`} className="mt-6 inline-block rounded bg-[#002855] px-6 py-3 font-bold text-white">Email your details</a>
        </div>
      </section>
      <CtaBand title="Meet your teacher in a free trial" />
    </SiteLayout>
  );
}

export function About() {
  return (
    <SiteLayout>
      <PageHead title="About Us" note="Online education that fits around family life." image="/site/hero/quran.jpg" />
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 s-section lg:grid-cols-2">
        <img src="/site/about.jpg" alt="A student taking notes during an online class" className="w-full rounded-md shadow-xl" />
        <div>
          <Heading title="Why we teach one to one" />
          <p className="mt-4">In a crowded class a quiet learner can fall behind without anyone noticing. At Campus 95 the teacher has one student at a time, so questions get answered and the pace can change.</p>
          <p className="mt-3">Families join us for Quran and Islamic studies, school subjects, languages, IT skills and exam preparation.</p>
          <Link to="/register" className="mt-6 inline-block rounded bg-[#002855] px-6 py-3 font-bold text-white">Register now</Link>
        </div>
      </section>
      <section className="bg-[#f4f2ee] s-section">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2">
          {[["Our mission", "Make good teaching reachable from any home, in any timezone."], ["Our vision", "Learners who are confident in their faith, their studies and their skills."]].map(([title, body]) => (
            <div key={title} className="rounded-md bg-white p-8"><h2 className="text-3xl font-extrabold text-[#002855]">{title}</h2><p className="mt-3 text-lg">{body}</p></div>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 s-section">
        <Heading center title="How we teach" />
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {APPROACH.map((item) => (
            <div key={item.title} className="flex flex-col items-center gap-4 rounded-md border-2 border-slate-100 p-6 sm:flex-row">
              <img src={item.image} alt="" loading="lazy" className="h-36 w-full shrink-0 rounded-md object-cover sm:w-52" />
              <div><h3 className="text-2xl font-bold text-[#002855]">{item.title}</h3><p className="mt-1">{item.text}</p></div>
            </div>
          ))}
        </div>
      </section>
      <section className="bg-[#f4f2ee] s-section">
        <div className="mx-auto max-w-6xl px-5">
          <Heading center title="What we care about" />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map(([title, body]) => (
              <div key={title} className="rounded-md bg-white p-6"><h3 className="text-xl font-bold text-[#002855]">{title}</h3><p className="mt-2 text-sm">{body}</p></div>
            ))}
          </div>
        </div>
      </section>
      <ClassStages />
      <div className="pt-20"><CtaBand /></div>
    </SiteLayout>
  );
}

export function Contact() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setDone((await api("/api/public/contact", "POST", form)).message || "Sent.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Server error.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <SiteLayout>
      <PageHead title="Contact Us" note="Ask about courses, timings or fees." image="/site/hero/class.jpg" />
      <section className="mx-auto grid max-w-6xl gap-5 px-4 pt-20 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["WhatsApp", CONTACT.phone, whatsappLink("Assalam o Alaikum, I have a question."), "#f4f2ee"],
          ["Call", CONTACT.phone, `tel:${CONTACT.phone.replace(/[^+\d]/g, "")}`, "#f4f2ee"],
          ["Email", CONTACT.email, `mailto:${CONTACT.email}`, "#f4f2ee"],
          ["Where we are", CONTACT.address, "https://maps.google.com/?q=Rawalpindi", "#f4f2ee"],
        ].map(([title, value, href, tint]) => (
          <a key={title} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" style={{ background: tint }} className="s-lift rounded-md p-6">
            <span className="s-display block text-2xl font-bold text-[#002855]">{title}</span>
            <span className="mt-1 block break-words text-sm">{value}</span>
          </a>
        ))}
      </section>
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 s-section lg:grid-cols-2">
        <img src="/site/about.jpg" alt="A student taking notes" loading="lazy" className="mx-auto max-h-[30rem] rounded-md object-cover" />
        <div>
        <h2 className="mb-5 text-3xl font-extrabold text-[#002855]">Send us a message</h2>
        {done ? <p role="status" className="rounded-lg bg-emerald-50 p-4 text-emerald-800">{done}</p> : (
          <form onSubmit={submit} className="space-y-3">
            <Problem text={error} />
            <Label text="Full name"><input required maxLength={100} className={field} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Label>
            <Label text="Email"><input required type="email" className={field} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Label>
            <Label text="Message"><textarea required rows={5} maxLength={2000} className={field} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></Label>
            <button disabled={busy} className={btn}>{busy ? "Sending..." : "Send message"}</button>
          </form>
        )}
        </div>
      </div>
      <div className="bg-[#f4f2ee]"><Faq /></div>
      <div className="pt-20"><CtaBand /></div>
    </SiteLayout>
  );
}
