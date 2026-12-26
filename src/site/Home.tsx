import { Link } from "react-router-dom";
import { Award, BookOpen, Clock, GraduationCap } from "lucide-react";
import SiteLayout from "./SiteLayout";
import CourseCard from "./CourseCard";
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

export default function Home() {
  const { data } = useData<SiteCourse[]>("/api/public/courses", []);
  const categories = [...new Set(data.map(categoryName))];

  return (
    <SiteLayout>
      <section className="relative overflow-hidden bg-[#002855] text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-10 select-none text-[22rem] font-black leading-none text-transparent" style={{ WebkitTextStroke: "2px rgba(249,115,22,0.3)" }}>95</span>
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <p className="font-bold text-orange-300">Online Quran, school subjects, languages and IT</p>
            <h1 className="mt-3 text-4xl font-black leading-[1.05] sm:text-6xl">Your own teacher, live and one to one.</h1>
            <p className="mt-4 max-w-md text-lg text-slate-300">Try Campus 95 free for 3 days. No payment needed to start.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/trial" className="rounded-xl bg-[#f97316] px-6 py-3.5 font-bold text-[#1a0d02] hover:bg-orange-400">Book a free trial</Link>
              <Link to="/our-courses" className="rounded-xl border border-white/40 px-6 py-3.5 font-bold hover:bg-white/10">View courses</Link>
            </div>
          </div>
          <img src="/site/hero.jpg" alt="A student attending an online class" className="w-full rounded-3xl border-8 border-white/10 object-cover shadow-2xl" />
        </div>
      </section>

      <section className="mx-auto -mt-8 grid max-w-6xl gap-4 px-4 sm:grid-cols-3">
        {FEATURES.map(([Icon, title, body]) => (
          <div key={title} className="relative rounded-2xl border bg-white p-6 shadow-lg">
            <Icon className="text-[#f97316]" />
            <h2 className="mt-3 font-bold text-[#002855]">{title}</h2>
            <p className="mt-1 text-sm">{body}</p>
          </div>
        ))}
      </section>

      {data.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-3xl font-black text-[#002855]">Our latest courses</h2>
            <Link to="/our-courses" className="font-bold text-[#f97316]">All courses →</Link>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.slice(0, 6).map((c) => <CourseCard key={c.id} course={c} />)}</div>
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
              <li key={title} className="rounded-2xl bg-white p-6">
                <span className="text-4xl font-black text-[#f97316]">{i + 1}</span>
                <h3 className="mt-2 font-bold text-[#002855]">{title}</h3>
                <p className="mt-1 text-sm">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-2">
        <img src="/site/kid.jpg" alt="A young student learning online" loading="lazy" className="mx-auto max-h-[420px] rounded-3xl object-cover" />
        <div>
          <h2 className="text-3xl font-black text-[#002855]">A leading online education provider</h2>
          <p className="mt-4">Campus 95 delivers high-quality, flexible learning led by expert instructors. Our goal is to make education accessible and tailored to your success.</p>
          <Link to="/register" className="mt-6 inline-block rounded-xl bg-[#002855] px-6 py-3.5 font-bold text-white">Register now</Link>
        </div>
      </section>
    </SiteLayout>
  );
}
