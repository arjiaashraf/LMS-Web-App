import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { SLIDES } from "./content";

const SECONDS = 6;

export default function Slider() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const slide = SLIDES[index];

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [index, paused]);

  return (
    <section className={`s-slides ${paused ? "is-paused" : ""}`} aria-label="Highlights">
      {SLIDES.map((s, i) => (
        <div key={s.image} aria-hidden="true" className={`s-slide ${i === index ? "is-on" : ""}`}>
          <img src={s.image} alt="" />
        </div>
      ))}
      <div className="s-shade" />
      <div className="s-wrap relative flex min-h-[inherit] flex-col justify-center pb-24 pt-36">
        <div key={index} className="s-copy max-w-2xl">
          <h1 className="text-4xl font-bold sm:text-6xl lg:text-7xl">{slide.title}<span className="block text-orange-400">{slide.accent}</span></h1>
          <p className="mt-5 max-w-lg text-lg text-slate-200">{slide.text}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/trial" className="s-btn s-btn-main">Book a free trial<ArrowUpRight size={17} /></Link>
            <Link to={slide.to} className="s-btn s-btn-line">{slide.link}</Link>
          </div>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-8">
        <div className="s-wrap flex items-center gap-3" style={{ "--time": `${SECONDS}s` } as CSSProperties}>
          {SLIDES.map((s, i) => (
            <button key={s.image} type="button" aria-label={`Show slide ${i + 1}`} aria-current={i === index} onClick={() => setIndex(i)} className="py-3">
              <span className={`s-bar block ${i === index ? "is-on" : ""}`} />
            </button>
          ))}
          <button type="button" aria-label={paused ? "Play slides" : "Pause slides"} onClick={() => setPaused(!paused)} className="ml-2 rounded border border-white/30 p-2">
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
        </div>
      </div>
    </section>
  );
}
