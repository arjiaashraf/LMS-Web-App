import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import SiteLayout, { PageHead } from "./SiteLayout";
import { CONTACT, TEAM, whatsappLink } from "./data";
import { CtaBand, Faq, Heading, PortalCards, Split } from "./blocks";
import Photo from "./Photo";
import { APPROACH, img, VALUES } from "./content";
import { api, btn, field, Label, Problem } from "../features/shared";

const DUTIES = [
  ["Prepare the lesson", "The teacher checks where you stopped last time."],
  ["Teach and listen", "You read, solve or speak, and get corrected on the spot."],
  ["Record the class", "Attendance, lesson covered and homework go into the portal."],
];

export function Team() {
  return (
    <SiteLayout>
      <PageHead title="Our Team" note="The people behind Campus 95." image={img("team-hero")} />
      <section className="mx-auto grid max-w-6xl gap-6 px-4 s-section sm:grid-cols-2 lg:grid-cols-4">
        {TEAM.map((person) => (
          <figure key={person.name} className="s-lift overflow-hidden rounded-md bg-[#f3f5f8] text-center">
            <Photo src={person.photo} alt={person.name} className="aspect-[4/5] w-full" />
            <figcaption className="p-5"><p className="s-display text-xl font-bold text-[#002855]">{person.name}</p><p className="font-semibold text-[#c2560c]">{person.role}</p></figcaption>
          </figure>
        ))}
      </section>
      <Split image={img("team-prepare")} title="What your teacher does for every class" tone="bg-[#f3f5f8]">
        <ol className="w-full space-y-5">
          {DUTIES.map(([title, body], i) => (
            <li key={title} className="flex gap-4">
              <span className="s-display flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f97316] text-lg font-semibold text-white">{i + 1}</span>
              <span><b className="block text-lg text-[#002855]">{title}</b>{body}</span>
            </li>
          ))}
        </ol>
      </Split>
      <Split image={img("team-join")} title="Would you like to teach with us?" note="Send us your subject, experience and the hours you are free." flip>
        <a href={`mailto:${CONTACT.email}?subject=Teaching%20at%20Campus%2095`} className="s-btn s-btn-navy">Email your details</a>
      </Split>
      <CtaBand title="Meet your teacher in a free trial" />
    </SiteLayout>
  );
}

export function About() {
  return (
    <SiteLayout>
      <PageHead title="About Us" note="Online education that fits around family life." image={img("about-hero")} />
      <Split image={img("about-one")} title="Why we teach one to one" note="In a crowded class a quiet learner can fall behind without anyone noticing. At Campus 95 the teacher has one student at a time, so questions get answered and the pace can change.">
        <p>Families join us for Quran and Islamic studies, school subjects, languages, IT skills and exam preparation.</p>
        <Link to="/register" className="s-btn s-btn-navy">Register now</Link>
      </Split>
      <section className="bg-[#f3f5f8] s-section">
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
              <Photo src={item.image} alt={item.title} className="h-36 w-full shrink-0 sm:w-52" />
              <div><h3 className="text-2xl font-bold text-[#002855]">{item.title}</h3><p className="mt-1">{item.text}</p></div>
            </div>
          ))}
        </div>
      </section>
      <Split image={img("about-values")} title="What we care about" tone="s-dark s-on-dark">
        <div className="grid w-full gap-5 sm:grid-cols-2">
          {VALUES.map(([title, body]) => (
            <div key={title} className="border-t-2 border-[#f97316] pt-3"><h3 className="text-xl font-semibold">{title}</h3><p className="mt-1 text-sm">{body}</p></div>
          ))}
        </div>
      </Split>
      <PortalCards />
      <CtaBand />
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
      <PageHead title="Contact Us" note="Ask about courses, timings or fees." image={img("contact-hero")} />
      <section className="mx-auto grid max-w-6xl gap-5 px-4 pt-20 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["WhatsApp", CONTACT.phone, whatsappLink("Assalam o Alaikum, I have a question."), "#f3f5f8"],
          ["Call", CONTACT.phone, `tel:${CONTACT.phone.replace(/[^+\d]/g, "")}`, "#f3f5f8"],
          ["Email", CONTACT.email, `mailto:${CONTACT.email}`, "#f3f5f8"],
          ["Where we are", CONTACT.address, "https://maps.google.com/?q=Rawalpindi", "#f3f5f8"],
        ].map(([title, value, href, tint]) => (
          <a key={title} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" style={{ background: tint }} className="s-lift rounded-md p-6">
            <span className="s-display block text-2xl font-bold text-[#002855]">{title}</span>
            <span className="mt-1 block break-words text-sm">{value}</span>
          </a>
        ))}
      </section>
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 s-section lg:grid-cols-2">
        <Photo src={img("contact-message")} alt="Sending a message from a phone" className="aspect-[4/3] w-full" />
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
      <div className="bg-[#f3f5f8]"><Faq /></div>
      <CtaBand />
    </SiteLayout>
  );
}
