import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Heading } from "./blocks";
import { WORLDS } from "./content";

const TINTS = ["#0b2a4a", "#143d35", "#4a2412", "#1f2350", "#3d1630"];

// Scroll par har card pichle card ke upar aata hai aur pichla peeche chala jata hai
export default function Showcase() {
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const cards = Array.from(list.current?.children ?? []) as HTMLElement[];
      cards.forEach((card, i) => {
        const next = cards[i + 1];
        const gap = next ? next.getBoundingClientRect().top - card.getBoundingClientRect().top : card.offsetHeight;
        const covered = Math.min(1, Math.max(0, 1 - gap / card.offsetHeight));
        card.style.setProperty("--covered", covered.toFixed(3));
      });
    };
    const onScroll = () => { frame ||= window.requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section className="s-wrap s-section">
      <Heading center title="What would you like to learn?" note="Five kinds of courses, each taught one to one." />
      <div ref={list} className="mt-12">
        {WORLDS.map((w, i) => (
          <article key={w.category} className="s-card" style={{ top: `${6 + i * 0.9}rem`, background: TINTS[i] }}>
            <div className="flex flex-col justify-center p-8 md:p-12">
              <h3 className="text-3xl font-semibold text-white md:text-4xl">{w.title}</h3>
              <p className="mt-4 text-lg text-slate-200">{w.text}</p>
              <Link to={`/our-courses?category=${encodeURIComponent(w.category)}`} className="s-btn s-btn-white mt-8 w-fit">See courses<ArrowUpRight size={17} /></Link>
            </div>
            <div className="overflow-hidden"><img src={w.image} alt="" loading="lazy" /></div>
          </article>
        ))}
      </div>
    </section>
  );
}
