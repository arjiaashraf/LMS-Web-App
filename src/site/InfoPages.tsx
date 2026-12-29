import { useState } from "react";
import { BookOpen, Eye, Languages, Laptop, Mail, MapPin, MessageCircle, MoonStar, Phone, Target } from "lucide-react";
import { Reveal } from "./Motion";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import SiteLayout, { PageHead } from "./SiteLayout";
import TeamGrid from "./TeamGrid";
import { CONTACT, whatsappLink } from "./data";
import { CtaBand, Faq, Heading, PortalCards, Split } from "./blocks";
import Photo from "./Photo";
import { APPROACH, img, VALUES } from "./content";
import { api, btn, field, Label, Problem } from "../features/shared";

const APPROACH_ICONS = [MoonStar, BookOpen, Languages, Laptop];

const DUTIES = [
  ["Prepare the lesson", "The teacher checks where you stopped last time."],
  ["Teach and listen", "You read, solve or speak, and get corrected on the spot."],
  ["Record the class", "Attendance, lesson covered and homework go into the portal."],
];

export function Team() {
  return (
    <SiteLayout>
      <PageHead title="Our Team" headline="The people behind Campus 95" note="Teachers and staff who look after every class." image={img("team-hero")} layout="middle">
        <ul className="s-tags">{["Quran teachers", "Subject tutors", "Management", "Web development"].map((t) => <li key={t}>{t}</li>)}</ul>
      </PageHead>
      <section className="s-wrap s-section">
        <Reveal><TeamGrid /></Reveal>
      </section>
      <Split image={img("teacher-desk")} title="What your teacher does for every class" tone="s-dark s-on-dark">
        <ol className="w-full space-y-5">
          {DUTIES.map(([title, body], i) => (
            <li key={title} className="flex gap-4">
              <span className="s-display flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f97316] text-lg font-semibold text-white">{i + 1}</span>
              <span><b className="block text-lg text-[#002855]">{title}</b>{body}</span>
            </li>
          ))}
        </ol>
      </Split>
      <Split image={img("group-class")} title="Would you like to teach with us?" note="Send us your subject, experience and the hours you are free." flip>
        <a href={`mailto:${CONTACT.email}?subject=Teaching%20at%20Campus%2095`} className="s-btn s-btn-navy">Email your details</a>
      </Split>
      <CtaBand title="Meet your teacher in a free trial" />
    </SiteLayout>
  );
}

export function About() {
  return (
    <SiteLayout>
      <PageHead title="About Us" headline="Online learning around family life" note="One teacher, one student, at a time that suits you." image={img("about-hero")} layout="right">
        <ul className="s-words">{["Patience", "Attention", "Progress"].map((t) => <li key={t}>{t}</li>)}</ul>
      </PageHead>
      <section className="s-wrap s-section grid gap-10 lg:grid-cols-2">
        <Heading title="Why we teach one to one" note="In a crowded class a quiet learner can fall behind without anyone noticing. At Campus 95 the teacher has one student at a time, so questions get answered and the pace can change." />
        <div className="lg:pt-4">
          <p className="mb-6 text-lg">Families join us for Quran and Islamic studies, school subjects, languages, IT skills and exam preparation.</p>
          <Link to="/register" className="s-btn s-btn-navy">Register now</Link>
        </div>
      </section>
      <section className="s-dark s-section">
        <div className="s-wrap grid gap-6 md:grid-cols-2">
          {([["Our mission", "Make good teaching reachable from any home, in any timezone.", Target, "left"], ["Our vision", "Learners who are confident in their faith, their studies and their skills.", Eye, "right"]] as const).map(([title, body, Icon, side]) => (
            <Reveal key={title} from={side} className="grid">
              <div className="s-mission">
                <span><Icon size={34} /></span>
                <h2>{title}</h2>
                <p>{body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 s-section">
        <Heading center title="How we teach" />
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {APPROACH.map((item, i) => {
            const Icon = APPROACH_ICONS[i];
            return (
              <Reveal key={item.title} delay={(i % 2) * 120} className="grid"><div className="s-card s-card-row">
                <span className="s-icon"><Icon size={26} /></span>
                <div><h3 className="text-2xl font-bold text-[#002855]">{item.title}</h3><p className="mt-1">{item.text}</p></div>
              </div></Reveal>
            );
          })}
        </div>
      </section>
      <section className="s-dark s-section">
        <div className="s-wrap">
        <Heading center title="What we care about" />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map(([title, body], i) => (
            <Reveal key={title} delay={i * 120}><div className="border-t-2 border-[#f97316] pt-4"><h3 className="text-xl font-semibold text-[#002855]">{title}</h3><p className="mt-1 text-sm">{body}</p></div></Reveal>
          ))}
        </div>
        </div>
      </section>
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
      <PageHead title="Contact Us" headline="Talk to us" note="Ask about courses, timings or fees." image={img("contact-hero")} layout="split">
        <div className="s-reach">
          <a href={whatsappLink("Assalam o Alaikum, I have a question.")} target="_blank" rel="noopener noreferrer"><MessageCircle size={22} /><span><b>Chat on WhatsApp</b>{CONTACT.phone}</span></a>
          <a href={`mailto:${CONTACT.email}`}><Mail size={22} /><span><b>Write an email</b>{CONTACT.email}</span></a>
        </div>
      </PageHead>
      <section className="s-wrap grid gap-5 pt-20 sm:grid-cols-2 lg:grid-cols-4">
        {([
          ["WhatsApp", CONTACT.phone, whatsappLink("Assalam o Alaikum, I have a question."), MessageCircle],
          ["Call", CONTACT.phone, `tel:${CONTACT.phone.replace(/[^+\d]/g, "")}`, Phone],
          ["Email", CONTACT.email, `mailto:${CONTACT.email}`, Mail],
          ["Where we are", CONTACT.address, "https://maps.google.com/?q=Rawalpindi", MapPin],
        ] as const).map(([title, value, href, Icon], i) => (
          <Reveal key={title} delay={i * 110} className="grid">
            <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="s-card s-contact">
              <span className="s-icon"><Icon size={26} /></span>
              <span className="s-display mt-4 block text-xl font-semibold text-[#002855]">{title}</span>
              <span className="mt-1 block break-all font-semibold text-[#1f2a3a]">{value}</span>
            </a>
          </Reveal>
        ))}
      </section>
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 s-section lg:grid-cols-2">
        <Photo src={img("contact-message")} alt="A student advisor replying to messages" className="aspect-[4/3] w-full" />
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
      <div className="s-dark"><Faq /></div>
      <CtaBand />
    </SiteLayout>
  );
}
