import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Plus, RotateCw } from "lucide-react";
import { FAQ, img, MODULES, STEPS } from "./content";
import { PLANS, whatsappLink } from "./data";
import Photo from "./Photo";
import { Reveal } from "./Motion";

export const Heading = ({ title, note, center = false }: { title: string; note?: string; center?: boolean }) => (
  <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
    <h2 className="s-h2">{title}</h2>
    {note && <p className="mt-3 text-lg">{note}</p>}
  </div>
);

// Photo ek taraf, baat doosri taraf
export function Split({ image, title, note, points, children, flip = false, tone = "" }: {
  image: string; title: string; note?: string; points?: string[]; children?: React.ReactNode; flip?: boolean; tone?: string;
}) {
  return (
    <section className={`s-section ${tone}`}>
      <div className="s-wrap grid items-center gap-12 lg:grid-cols-2">
        <Photo src={image} alt={title} className={`aspect-[4/3] w-full ${flip ? "lg:order-2" : ""}`} />
        <Reveal>
          <Heading title={title} note={note} />
          {points && (
            <ul className="mt-6">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-4 border-b border-current/15 py-4"><Check className="mt-1 shrink-0 text-[#f97316]" size={18} />{point}</li>
              ))}
            </ul>
          )}
          {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
        </Reveal>
      </div>
    </section>
  );
}

// Card par click: ulat kar tafseel dikhata hai
function FlipCard({ image, name, title, points }: { image: string; name: string; title: string; points: string[] }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <button type="button" aria-pressed={flipped} onClick={() => setFlipped(!flipped)} className={`s-flip ${flipped ? "is-flipped" : ""}`}>
      <span className="s-flip-inner">
        <span className="s-flip-face" aria-hidden={flipped}>
          <img src={image} alt="" loading="lazy" />
          <span className="s-shade" />
          <span className="relative mt-auto block p-5 text-left text-white">
            <span className="s-display block text-2xl font-semibold">{name}</span>
            <span className="mt-1 flex items-center gap-2 text-sm text-orange-300"><RotateCw size={14} />Tap to read more</span>
          </span>
        </span>
        <span className="s-flip-face s-flip-back" aria-hidden={!flipped}>
          <span className="s-display block text-xl font-semibold text-white">{title}</span>
          {points.map((point) => <span key={point} className="mt-3 flex items-start gap-2 text-sm"><Check size={16} className="mt-1 shrink-0 text-[#f97316]" />{point}</span>)}
        </span>
      </span>
    </button>
  );
}

export function PortalCards() {
  return (
    <section className="s-section bg-[#f3f5f8]">
      <div className="s-wrap">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Heading title="Everything around your class, in one portal" note="Tap a card to turn it over." />
          <Link to="/how-it-works" className="s-link">See how it works<ArrowUpRight size={16} /></Link>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.map((m, i) => <Reveal key={m.id} delay={(i % 4) * 90}><FlipCard image={m.image} name={m.name} title={m.title} points={m.points} /></Reveal>)}
          <Link to="/trial" className="s-dark flex min-h-[19rem] flex-col justify-end rounded-xl p-6 transition-transform hover:-translate-y-1">
            <span className="s-display text-2xl font-semibold text-white">Try it with 3 free classes</span>
            <span className="mt-2 flex items-center gap-2 text-orange-300">Book a free trial<ArrowUpRight size={16} /></span>
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Steps() {
  return (
    <section className="s-wrap s-section">
      <Heading title="From first message to first class" />
      <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, i) => (
          <li key={step.title}>
            <Reveal delay={i * 120}>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#002855] font-bold text-white">{i + 1}</span>
                <span className="h-px grow bg-slate-300" />
              </div>
              <Photo src={step.image} alt={step.title} className="mt-4 h-48 w-full" />
              <h3 className="mt-4 text-2xl font-semibold text-[#002855]">{step.title}</h3>
              <p>{step.text}</p>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Plans() {
  const plans = [
    { name: "Quran and Islamic studies", price: PLANS["Islamic Courses"], note: "Noorani Qaida, Nazra, Tajweed, Hifz, translation, Tafseer, Hadith and Islamic studies.", to: "Islamic Courses" },
    { name: "School subjects", price: PLANS["Subject Tutoring"], note: "English, Maths, Science, Physics, Chemistry and Biology.", to: "Subject Tutoring", best: true },
    { name: "IT, languages and exams", price: 0, note: "Programming, web design, Arabic, Urdu, English, GCSE, IGCSE, SAT, AP and NAPLAN.", to: "IT Courses" },
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {plans.map((p, i) => (
        <Reveal key={p.name} delay={i * 100} className="grid">
          <div className={`s-plan flex flex-col rounded-2xl p-8 ${p.best ? "s-dark" : "border border-slate-200 bg-white"}`}>
            <h3 className={`text-2xl font-semibold ${p.best ? "" : "text-[#002855]"}`}>{p.name}</h3>
            <p className="mt-2 text-sm">{p.note}</p>
            <p className={`s-display mt-6 text-5xl font-semibold ${p.best ? "text-white" : "text-[#002855]"}`}>
              {p.price ? <>${p.price}<span className="text-base font-normal opacity-70"> / month</span></> : <span className="text-3xl">Ask for fee</span>}
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {["Live one to one classes", "Your own monthly timetable", "Attendance and lesson record", "Monthly progress report"].map((line) => (
                <li key={line} className="flex gap-2"><Check size={16} className="mt-1 shrink-0 text-[#f97316]" />{line}</li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3 pt-2">
              {p.price ? <Link to="/trial" className="s-btn s-btn-main">Start free trial<ArrowUpRight size={16} /></Link>
                : <a className="s-btn s-btn-navy" target="_blank" rel="noopener noreferrer" href={whatsappLink("Assalam o Alaikum, please tell me the fee for your IT, language or exam preparation courses.")}>Ask on WhatsApp</a>}
              <Link to={`/our-courses?category=${encodeURIComponent(p.to)}`} className="s-link self-center">Courses</Link>
            </div>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

export function Faq({ items = FAQ }: { items?: [string, string][] }) {
  return (
    <section className="s-wrap s-section grid gap-10 lg:grid-cols-[1fr_1.6fr]">
      <Heading title="Questions people ask" note="Something else? Send us a message on WhatsApp." />
      <div className="border-t border-slate-200">
        {items.map(([q, a]) => (
          <details key={q} className="group border-b border-slate-200 py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold text-[#002855]">
              {q}<Plus className="shrink-0 text-[#f97316] transition group-open:rotate-45" />
            </summary>
            <p className="mt-3 max-w-xl">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function CtaBand({ title = "Try your first 3 days free", image = img("courses-hero") }: { title?: string; image?: string }) {
  return (
    <section className="s-band" style={{ backgroundImage: `url(${image})` }}>
      <div className="s-shade" />
      <div className="s-wrap relative flex min-h-[24rem] flex-col justify-center py-16 text-white">
        <Reveal>
          <h2 className="max-w-xl text-4xl font-semibold !text-white sm:text-5xl">{title}</h2>
          <p className="mt-3 text-lg text-slate-200">Choose a course and a time. We arrange your teacher.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/trial" className="s-btn s-btn-main">Book a free trial<ArrowUpRight size={17} /></Link>
            <a href={whatsappLink("Assalam o Alaikum, I have a question about your classes.")} target="_blank" rel="noopener noreferrer" className="s-btn s-btn-line">Ask on WhatsApp</a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
