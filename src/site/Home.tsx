import { Link } from "react-router-dom";
import { Award, BookOpen, CalendarCheck, Clock, GraduationCap, Sparkles, Video } from "lucide-react";
import SiteLayout from "./SiteLayout";
import CourseCard from "./CourseCard";
import { Reveal, RotatingWord } from "./Motion";
import { categoryName, type SiteCourse } from "./data";
import { useData } from "../features/shared";

const FEATURES = [
  [Clock, "Flexible learning", "Study from anywhere with fully online classes, at a time that suits you."],
  [GraduationCap, "Expert instructors", "Learn from certified teachers with real-world experience."],
  [Award, "Lead to success", "Courses designed to build skills and confidence."],
] as const;
const STEPS = [
  ["Book your free trial", "Choose a course, a day and a time in your own timezone."],
  ["Learn free for 3 days", "We assign your teacher and send the class link."],
  ["Join and track progress", "Get your portal login for classes, attendance, results and certificates."],
];

const WORDS = ["Quran & Tajweed", "Maths & Science", "English", "IT Skills"];
const SUBJECTS = ["Quran", "Tajweed", "Hifz", "Mathematics", "Physics", "Chemistry", "Biology", "English", "Arabic", "Computer", "IELTS"];
const DOTS = [["8%", "18%", 10, 0], ["46%", "10%", 6, 1.2], ["55%", "80%", 12, 2.1], ["92%", "22%", 8, 0.6], ["30%", "86%", 7, 3]] as const;

export default function Home() {
  const { data } = useData<SiteCourse[]>("/api/public/courses", []);
  const categories = [...new Set(data.map(categoryName))];

  return (
    <SiteLayout>
      <section className="s-hero relative overflow-hidden text-white">
        <span aria-hidden="true" className="s-blob -left-20 top-0 h-72 w-72 bg-[#f97316]" />
        <span aria-hidden="true" className="s-blob bottom-0 right-0 h-80 w-80 bg-[#38bdf8]" style={{ animationDelay: "-5s" }} />
        {DOTS.map(([left, top, size, delay]) => <span key={left} aria-hidden="true" className="s-dot" style={{ left, top, width: size, height: size, animationDelay: `${delay}s` }} />)}
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-28 pt-14 lg:grid-cols-2 lg:pb-36 lg:pt-20">
          <div>
            <p className="s-rise inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-bold text-orange-200"><Sparkles size={15} />3 days free trial</p>
            <h1 className="s-rise mt-5 text-4xl font-black leading-[1.1] sm:text-6xl" style={{ animationDelay: ".12s" }}>
              Learn <span className="block overflow-hidden pb-2"><RotatingWord words={WORDS} /></span>with your own teacher.
            </h1>
            <p className="s-rise mt-4 max-w-md text-lg text-slate-200" style={{ animationDelay: ".24s" }}>Live, one to one online classes at your own time. No payment needed to start.</p>
            <div className="s-rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: ".36s" }}>
              <Link to="/trial" className="s-shine rounded-full bg-[#f97316] px-7 py-3.5 font-bold text-[#1a0d02] shadow-lg shadow-orange-500/40 transition hover:scale-105">Book a free trial</Link>
              <Link to="/our-courses" className="rounded-full border border-white/40 px-7 py-3.5 font-bold transition hover:bg-white hover:text-[#002855]">View courses</Link>
            </div>
          </div>
          <div className="s-rise relative" style={{ animationDelay: ".3s" }}>
            <img src="/site/hero.jpg" alt="A student attending an online class" className="s-photo w-full rounded-[2.5rem] border-8 border-white/15 object-cover shadow-2xl" />
            <div className="s-float absolute -left-2 -top-5 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-[#002855] shadow-xl sm:-left-6" style={{ animationDelay: "-1s" }}>
              <span className="rounded-xl bg-orange-100 p-2 text-[#f97316]"><Video size={18} /></span>Live one to one
            </div>
            <div className="s-float absolute -bottom-6 right-2 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-[#002855] shadow-xl sm:-right-4" style={{ animationDelay: "-3s" }}>
              <span className="rounded-xl bg-sky-100 p-2 text-sky-600"><CalendarCheck size={18} /></span>Pick your own time
            </div>
          </div>
        </div>
        <svg aria-hidden="true" viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute -bottom-px left-0 h-12 w-full fill-white sm:h-20">
          <path d="M0 48 C240 90 480 0 720 32 C960 64 1200 90 1440 30 L1440 80 L0 80 Z" />
        </svg>
      </section>

      <section className="mx-auto -mt-6 grid max-w-6xl gap-4 px-4 sm:grid-cols-3">
        {FEATURES.map(([Icon, title, body], i) => (
          <Reveal key={title} delay={i * 130} className="relative">
            <div className="s-lift h-full rounded-3xl border border-slate-100 bg-white p-6 shadow-lg">
              <span className="s-icon inline-flex rounded-2xl bg-gradient-to-br from-orange-400 to-[#f97316] p-3 text-white"><Icon /></span>
              <h2 className="mt-4 text-lg font-bold text-[#002855]">{title}</h2>
              <p className="mt-1 text-sm">{body}</p>
            </div>
          </Reveal>
        ))}
      </section>

      <section aria-label="Subjects we teach" className="mt-14 overflow-hidden bg-orange-50 py-4">
        <div className="s-marquee">
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0 flex-wrap">
              {SUBJECTS.map((name) => <li key={name} className="flex items-center gap-2 px-6 font-bold text-[#002855]"><Sparkles size={14} className="text-[#f97316]" />{name}</li>)}
            </ul>
          ))}
        </div>
      </section>

      {data.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-3xl font-black text-[#002855]">Our latest courses</h2>
            <Link to="/our-courses" className="font-bold text-[#f97316]">All courses →</Link>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.slice(0, 6).map((c, i) => <Reveal key={c.id} delay={(i % 3) * 120} className="grid"><CourseCard course={c} /></Reveal>)}</div>
          <div className="mt-8 flex flex-wrap gap-3">
            {categories.map((name) => (
              <Link key={name} to={`/our-courses?category=${encodeURIComponent(name)}`} className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold text-[#002855] hover:border-[#f97316]">
                <BookOpen size={15} />{name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="bg-[#f4f6fb] py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-3xl font-black text-[#002855]">How it works</h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-3">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="grid">
                <Reveal delay={i * 150} className="grid">
                  <div className="s-lift rounded-3xl bg-white p-6">
                    <span className="s-icon inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#002855] text-xl font-black text-white">{i + 1}</span>
                    <h3 className="mt-3 font-bold text-[#002855]">{title}</h3>
                    <p className="mt-1 text-sm">{body}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-2">
        <Reveal><img src="/site/kid.jpg" alt="A young student learning online" loading="lazy" className="s-photo mx-auto max-h-[420px] rounded-[2.5rem] object-cover shadow-xl" /></Reveal>
        <Reveal delay={150}>
          <h2 className="text-3xl font-black text-[#002855]">A leading online education provider</h2>
          <p className="mt-4">Campus 95 delivers high-quality, flexible learning led by expert instructors. Our goal is to make education accessible and tailored to your success.</p>
          <Link to="/register" className="mt-6 inline-block rounded-xl bg-[#002855] px-6 py-3.5 font-bold text-white">Register now</Link>
        </Reveal>
      </section>
    </SiteLayout>
  );
}
