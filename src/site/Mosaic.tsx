import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";

const img = (name: string) => `/site/courses/${name}.jpg`;
// [tasveer, naam, category, left, top, width, height, kis taraf se aaye]
const TILES = [
  ["arabic-language-courses", "Arabic", "Language Courses", 2, 17, 21, 29, -160, -60],
  ["hadith-course-islamic-courses", "Hadith", "Islamic Courses", 6, 49, 17, 33, -200, 80],
  ["chemistry-subject-tutoring", "Chemistry", "Subject Tutoring", 77, 17, 21, 24, 160, -60],
  ["web-design-it-courses", "Web design", "IT Courses", 77, 44, 18, 30, 200, 40],
  ["quran-translation-islamic-courses", "Quran translation", "Islamic Courses", 25, 80, 24, 18, -40, 160],
  ["physics-subject-tutoring", "Physics", "Subject Tutoring", 51, 80, 24, 18, 40, 160],
] as const;

export default function Mosaic() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const update = () => {
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      const room = box.height - window.innerHeight;
      // Pehle 70% scroll mein collage mukammal, phir thori der ruka rahe
      const progress = room > 0 ? Math.min(1, Math.max(0, -box.top / (room * 0.7))) : 1;
      ref.current!.style.setProperty("--p", progress.toFixed(3));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <section ref={ref} className="s-mosaic" aria-label="Courses in pictures">
      <div className="s-stage">
        <h2 className="s-mosaic-title s-h2 absolute inset-x-0 top-[3%] text-center" style={{ opacity: "var(--p)" }}>One teacher, many subjects</h2>
        <div className="s-tile s-center">
          <img src="/site/hero/quran.jpg" alt="Two children learning the Quran with a laptop" />
          <span className="text-xl sm:text-2xl">Learn from home</span>
        </div>
        {TILES.map(([file, label, category, left, top, width, height, dx, dy]) => (
          <Link key={file} to={`/our-courses?category=${encodeURIComponent(category)}`} className="s-tile s-side s-zoomer"
            style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%`, "--dx": `${dx}px`, "--dy": `${dy}px` } as CSSProperties}>
            <img src={img(file)} alt="" loading="lazy" /><span>{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
