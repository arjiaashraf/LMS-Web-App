import { Link } from "react-router-dom";
import { ArrowUpRight, BookOpen, GraduationCap, Languages, Laptop, MoonStar } from "lucide-react";
import { WORLDS } from "./content";
import { Reveal } from "./Motion";

const ICONS = [MoonStar, BookOpen, Languages, Laptop, GraduationCap];

// Course ke 5 hisse. onPick diya ho to filter button, warna courses page ka link.
export default function Worlds({ active, onPick }: { active?: string; onPick?: (category: string) => void }) {
  return (
    <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {WORLDS.map((w, i) => {
        const Icon = ICONS[i];
        const body = (
          <>
            <span className="s-icon"><Icon size={26} /></span>
            <span className="s-display mt-5 block text-xl font-semibold text-[#002855]">{w.title}</span>
            <span className="mt-2 block text-sm">{w.text}</span>
            {!onPick && <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#c2560c]">View courses<ArrowUpRight size={15} /></span>}
          </>
        );
        return (
          <Reveal key={w.category} delay={i * 80} className="grid">
            {onPick
              ? <button type="button" aria-pressed={active === w.category} onClick={() => onPick(w.category)} className="s-card">{body}</button>
              : <Link to={`/our-courses?category=${encodeURIComponent(w.category)}`} className="s-card">{body}</Link>}
          </Reveal>
        );
      })}
    </div>
  );
}
