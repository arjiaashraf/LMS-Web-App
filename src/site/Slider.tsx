import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { SLIDES } from "./content";

const SECONDS = 6;

export default function Slider() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [index]);

  return (
    <section className="s-hero s-hero-home" aria-label="Highlights" style={{ "--time": `${SECONDS}s` } as CSSProperties}>
      {SLIDES.map((s, i) => (
        <img key={s.image} src={s.image} alt="" className={`s-slide ${i === index ? "is-on" : i === (index + SLIDES.length - 1) % SLIDES.length ? "was-on" : ""}`} />
      ))}
      <div className="s-shade" />
      <div className="s-wrap relative flex grow flex-col justify-end pb-8 pt-36">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-semibold sm:text-6xl">Live one to one classes from your home</h1>
          <p className="mt-5 max-w-lg text-lg text-slate-100">Quran, school subjects, languages and IT, with your own teacher at a time that suits your family.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/trial" className="s-btn s-btn-main">Book a free trial<ArrowUpRight size={17} /></Link>
            <Link to="/our-courses" className="s-btn s-btn-line">See our courses</Link>
          </div>
        </div>
        <div className="mt-10 grid grid-cols-6 gap-2 sm:gap-3">
          {SLIDES.map((s, i) => (
            <button key={s.tab} type="button" aria-current={i === index} onClick={() => setIndex(i)} className="s-tab">
              <span className={`s-bar ${i === index ? "is-on" : ""}`} />
              <span className="hidden pt-3 sm:block">{s.tab}</span>
              <span className="sr-only sm:hidden">{s.tab}</span>
            </button>
          ))}
        </div>
      </div>
      <a href="#intro" aria-label="Scroll down" className="s-down"><ArrowDown size={18} /></a>
    </section>
  );
}
