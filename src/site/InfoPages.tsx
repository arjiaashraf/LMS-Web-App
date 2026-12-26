import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import SiteLayout, { PageHead } from "./SiteLayout";
import { CONTACT, TEAM } from "./data";
import { api, btn, field, Label, Problem } from "../features/shared";

export function Team() {
  return (
    <SiteLayout>
      <PageHead title="Our Team" note="The people behind Campus 95." />
      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        {TEAM.map((person) => (
          <figure key={person.name} className="overflow-hidden rounded-2xl border">
            <img src={person.photo} alt={person.name} loading="lazy" className="aspect-square w-full object-cover" />
            <figcaption className="p-4"><p className="font-bold text-[#002855]">{person.name}</p><p className="text-sm text-[#f97316]">{person.role}</p></figcaption>
          </figure>
        ))}
      </div>
    </SiteLayout>
  );
}

export function About() {
  return (
    <SiteLayout>
      <PageHead title="About Us" note="Accessible, flexible and effective online education." />
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 lg:grid-cols-2">
        <img src="/site/about.jpg" alt="A student taking notes during an online class" className="rounded-3xl" />
        <div>
          <h2 className="text-3xl font-black text-[#002855]">Why choose Campus 95 for learning</h2>
          <ul className="mt-5 list-disc space-y-3 pl-5">
            <li>Study on your schedule with flexible online classes.</li>
            <li>Get guidance from certified instructors with real-world experience.</li>
            <li>Build practical skills that prepare you for real success.</li>
          </ul>
          <Link to="/register" className="mt-6 inline-block rounded-xl bg-[#002855] px-6 py-3 font-bold text-white">Register now</Link>
        </div>
      </div>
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
      <PageHead title="Contact Us" note={`${CONTACT.address} · ${CONTACT.phone} · ${CONTACT.email}`} />
      <div className="mx-auto max-w-2xl px-4 py-12">
        <h2 className="mb-5 text-2xl font-black text-[#002855]">Get in touch</h2>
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
    </SiteLayout>
  );
}
