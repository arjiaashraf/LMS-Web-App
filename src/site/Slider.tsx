import { useEffect, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { SLIDES } from "./content";

const SECONDS = 5;

export default function Slider() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const slide = SLIDES[index];

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [index, paused]);

  // Mouse ke saath photos halka sa ghoomti hain
  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", ((e.clientX - box.left) / box.width - 0.5).toFixed(3));
    e.currentTarget.style.setProperty("--y", ((e.clientY - box.top) / box.height - 0.5).toFixed(3));
  };

  return (
    <section className={`s-hero ${paused ? "is-paused" : ""}`} aria-label="Highlights">
      <div className="s-wrap relative grid items-center gap-14 pb-20 pt-32 lg:min-h-[max(100svh,40rem)] lg:grid-cols-[1fr_1.15fr]">
        <div>
          <div key={index} className="s-copy lg:min-h-[21rem]">
            <h1 className="text-4xl font-bold sm:text-6xl">{slide.title}<span className="block text-orange-400">{slide.accent}</span></h1>
            <p className="mt-5 max-w-lg text-lg text-slate-200">{slide.text}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/trial" className="s-btn s-btn-main">Book a free trial<ArrowUpRight size={17} /></Link>
              <Link to={slide.to} className="s-btn s-btn-line">{slide.link}</Link>
            </div>
          </div>
          <div className="mt-8 flex items-center gap-3" style={{ "--time": `${SECONDS}s` } as CSSProperties}>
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
        <div className="s-deck" onPointerMove={tilt}>
          {SLIDES.map((s, i) => (
            <img key={s.image} src={s.image} alt="" data-pos={(i - index + SLIDES.length) % SLIDES.length} />
          ))}
        </div>
      </div>
    </section>
  );
}
