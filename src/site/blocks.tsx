import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Plus } from "lucide-react";
import { Reveal } from "./Motion";
import { CLASS_STAGES, FAQ, WORLDS } from "./content";
import { whatsappLink } from "./data";

export const Heading = ({ title, note, center = false }: { title: string; note?: string; center?: boolean }) => (
  <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
    <h2 className="s-h2">{title}</h2>
    {note && <p className="mt-3 text-lg">{note}</p>}
  </div>
);

export function Worlds() {
  return (
    <section className="s-wrap s-section">
      <Heading title="What would you like to learn?" note="Five kinds of courses, each taught one to one." />
      <div className="mt-10 grid gap-4 md:grid-cols-6">
        {WORLDS.map((w, i) => (
          <Reveal key={w.category} delay={(i % 3) * 90} className={i < 2 ? "md:col-span-3" : "md:col-span-2"}>
            <Link to={`/our-courses?category=${encodeURIComponent(w.category)}`} className="s-zoomer relative block h-80 rounded-md">
              <img src={w.image} alt="" loading="lazy" className="h-full w-full object-cover" />
              <span className="absolute inset-0 bg-gradient-to-t from-[#07121f] via-[#07121f]/55 to-transparent" />
              <span className="absolute inset-x-6 bottom-6 text-white">
                <span className="s-display flex items-center justify-between gap-3 text-2xl font-semibold">{w.title}<ArrowUpRight className="shrink-0 text-orange-400" /></span>
                <span className="mt-1 block text-sm text-slate-200">{w.text}</span>
              </span>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function ClassStages() {
  const [active, setActive] = useState(1);
  const stage = CLASS_STAGES[active];
  return (
    <section className="s-section bg-[#f4f2ee]">
      <div className="s-wrap">
        <Heading title="What a class looks like" />
        <div role="group" aria-label="Class steps" className="mt-8 flex flex-wrap gap-2 border-b border-slate-300">
          {CLASS_STAGES.map((s, i) => (
            <button key={s.name} type="button" aria-pressed={active === i} onClick={() => setActive(i)}
              className={`-mb-px border-b-4 px-5 py-3 font-bold ${active === i ? "border-[#f97316] text-[#002855]" : "border-transparent text-slate-500"}`}>{s.name}</button>
          ))}
        </div>
        <div key={stage.name} className="s-copy mt-10 grid items-center gap-10 lg:grid-cols-2">
          <img src={stage.image} alt="" className="h-80 w-full rounded-md object-cover sm:h-96" />
          <ul>
            {stage.points.map((point) => (
              <li key={point} className="flex items-start gap-4 border-b border-slate-300 py-5 text-lg text-[#002855]">
                <Check className="mt-1 shrink-0 text-[#f97316]" />{point}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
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
    <section className="s-wrap pb-24">
      <div className="s-dark flex flex-wrap items-center justify-between gap-6 rounded-md p-8 sm:p-14">
        <div>
          <h2 className="text-3xl font-semibold sm:text-4xl">{title}</h2>
          <p className="mt-2">Choose a course and a time. We arrange your teacher.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/trial" className="s-btn s-btn-main">Book a free trial<ArrowUpRight size={17} /></Link>
          <a href={whatsappLink("Assalam o Alaikum, I have a question about your classes.")} target="_blank" rel="noopener noreferrer" className="s-btn s-btn-line">Ask on WhatsApp</a>
        </div>
      </div>
    </section>
  );
}
