import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Check, GraduationCap, MessageCircle, Plus, RotateCw, Video } from "lucide-react";
import { FAQ, MODULES, STEPS } from "./content";
import { PLANS, whatsappLink } from "./data";
import Photo from "./Photo";
import { ICONS } from "./icons";
import { Reveal } from "./Motion";

export const Heading = ({ title, note, center = false }: { title: string; note?: string; center?: boolean }) => (
  <Reveal stagger className={center ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
    <h2 className="s-h2">{title}</h2>
    {note && <p className="mt-3 text-lg">{note}</p>}
  </Reveal>
);

// Photo ek taraf, baat doosri taraf
export function Split({ image, title, note, points, children, flip = false, tone = "" }: {
  image: string; title: string; note?: string; points?: string[]; children?: React.ReactNode; flip?: boolean; tone?: string;
}) {
  return (
    <section className={`s-section ${tone}`}>
      <div className="s-wrap grid items-center gap-12 lg:grid-cols-2">
        <Photo src={image} alt={title} className={`aspect-[4/3] w-full ${flip ? "lg:order-2" : ""}`} />
        <div>
          <Heading title={title} note={note} />
          {points && (
            <Reveal stagger><ul className="s-points mt-6">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-4 border-b border-current/15 py-4"><Check className="mt-1 shrink-0 text-[#f97316]" size={18} />{point}</li>
              ))}
            </ul></Reveal>
          )}
          {children && <Reveal delay={150} className="mt-8 flex flex-wrap gap-3">{children}</Reveal>}
        </div>
      </div>
    </section>
  );
}


// Card par click: ulat kar tafseel dikhata hai
function FlipCard({ id, name, title, points }: { id: string; name: string; title: string; points: string[] }) {
  const [flipped, setFlipped] = useState(false);
  const Icon = ICONS[id] ?? Check;
  return (
    <button type="button" aria-pressed={flipped} onClick={() => setFlipped(!flipped)} className={`s-flip ${flipped ? "is-flipped" : ""}`}>
      <span className="s-flip-inner">
        <span className="s-flip-face s-flip-front" aria-hidden={flipped}>
          <span className="s-icon"><Icon size={28} /></span>
          <span className="mt-auto block">
            <span className="s-display block text-2xl font-semibold text-[#002855]">{name}</span>
            <span className="mt-2 flex items-center gap-2 text-sm font-semibold text-[#c2560c]"><RotateCw size={14} />Tap to read more</span>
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
    <section className="s-dark s-section">
      <div className="s-wrap">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Heading title="Everything around your class, in one portal" note="Tap a card to turn it over." />
          <Link to="/how-it-works" className="s-link">See how it works<ArrowUpRight size={16} /></Link>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.map((m, i) => <Reveal key={m.id} delay={(i % 4) * 90}><FlipCard id={m.id} name={m.name} title={m.title} points={m.points} /></Reveal>)}
          <Link to="/trial" className="s-dark flex min-h-[15rem] flex-col justify-end rounded-xl p-6 transition-transform hover:-translate-y-1">
            <span className="s-display text-2xl font-semibold text-white">Try it with 3 free classes</span>
            <span className="mt-2 flex items-center gap-2 text-orange-300">Book a free trial<ArrowUpRight size={16} /></span>
          </Link>
        </div>
      </div>
    </section>
  );
}

const STEP_ICONS = [CalendarDays, MessageCircle, Video, GraduationCap];

export function Steps() {
  return (
    <section className="s-dark s-section">
      <div className="s-wrap">
      <Heading title="From first message to first class" />
      <ol className="s-steps mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, i) => {
          const Icon = STEP_ICONS[i];
          return (
            <li key={step.title} className="grid">
              <Reveal delay={i * 120} className="grid">
                <div className="s-card">
                  <div className="flex w-full items-center justify-between">
                    <span className="s-icon"><Icon size={26} /></span>
                    <span className="s-stepnum">{i + 1}</span>
                  </div>
                  <h3 className="mt-6 text-2xl font-semibold text-[#002855]">{step.title}</h3>
                  <p className="mt-1">{step.text}</p>
                </div>
              </Reveal>
            </li>
          );
        })}
      </ol>
      </div>
    </section>
  );
}

export function Plans() {
  return (
    <div className="space-y-12">
      {Object.entries(PLANS).map(([category, plan], row) => (
        <div key={category}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-2xl font-semibold text-[#002855]">{plan.title}</h3>
            <Link to={`/our-courses?category=${encodeURIComponent(category)}#list`} className="s-link">See courses</Link>
          </div>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {plan.options.map((option, column) => {
              const dark = column === 1;
              return (
              <div key={option.days} className={`s-plan flex flex-col rounded-2xl p-7 ${dark ? "s-dark" : "border border-slate-200 bg-white"}`}>
                <h4 className={`text-lg font-semibold ${dark ? "text-white" : "text-[#002855]"}`}>{option.days} sessions a week</h4>
                <p className={`s-display mt-3 text-5xl font-semibold ${dark ? "text-white" : "text-[#002855]"}`}>
                  ${option.price}<span className="text-base font-normal opacity-70"> / month</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-sm">
                  {[`${option.days * 4} sessions per month`, `${plan.length} per session`, "1 to 1 live session", "Flexible timings", "Attendance and monthly progress report"].map((line) => (
                    <li key={line} className="flex gap-2"><Check size={16} className="mt-1 shrink-0 text-[#f97316]" />{line}</li>
                  ))}
                </ul>
                <Link to="/trial" className="s-btn s-btn-main mt-6 justify-center">Start free trial<ArrowUpRight size={16} /></Link>
              </div>
              );
            })}
            {row === 1 && (
              <div className="s-plan flex flex-col rounded-2xl border border-slate-200 bg-white p-7">
                <h4 className="text-lg font-semibold text-[#002855]">IT, languages and exams</h4>
                <p className="s-display mt-3 text-4xl font-semibold text-[#002855]">Ask for fee</p>
                <p className="mt-5 text-sm">Programming, web design, Arabic, Urdu, English, GCSE, IGCSE, SAT, AP and NAPLAN.</p>
                <a className="s-btn s-btn-navy mt-auto justify-center" target="_blank" rel="noopener noreferrer" href={whatsappLink("Assalam o Alaikum, please tell me the fee for your IT, language or exam preparation courses.")}>Ask on WhatsApp</a>
              </div>
            )}
          </div>
        </div>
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

export function CtaBand({ title = "Try your first 3 days free" }: { title?: string }) {
  return (
    <section className="s-wrap py-16">
      <Reveal>
        <div className="s-cta">
          <div className="relative">
            <h2 className="s-h2">{title}</h2>
            <p className="mt-3 text-lg">Choose a course and a time. We arrange your teacher.</p>
            <ol className="s-days mt-7" aria-label="Free trial days">
              {["Meet your teacher", "Learn and practise", "Decide"].map((text, i) => (
                <li key={text}><b>Day {i + 1}</b><span>{text}</span></li>
              ))}
            </ol>
          </div>
          <div className="relative flex flex-wrap gap-3">
            <Link to="/trial" className="s-btn s-btn-main s-glow">Book a free trial<ArrowUpRight size={17} /></Link>
            <a href={whatsappLink("Assalam o Alaikum, I have a question about your classes.")} target="_blank" rel="noopener noreferrer" className="s-btn s-btn-line">Ask on WhatsApp</a>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
