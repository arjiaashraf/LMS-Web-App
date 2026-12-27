import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import SiteLayout, { PageHead } from "./SiteLayout";
import CourseCard from "./CourseCard";
import { ClassStages, CtaBand, Faq, Heading } from "./blocks";
import { FAQ, WORLDS } from "./content";
import { categoryName, courseImage, SHOW_FEES, type SiteCourse } from "./data";
import { Problem, useData } from "../features/shared";

export default function CourseList() {
  const { data, error } = useData<SiteCourse[]>("/api/public/courses", []);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const active = params.get("category") || "All";
  const shown = data.filter((c) => (active === "All" || categoryName(c) === active) && c.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <SiteLayout>
      <PageHead title="Courses" note="Pick a course and try it free for 3 days." image="/site/hero/code.jpg" />
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 pt-14 md:grid-cols-5">
        {WORLDS.map((w) => (
          <button key={w.category} type="button" aria-pressed={active === w.category} onClick={() => setParams({ category: w.category })}
            className={`s-zoomer relative h-32 rounded-md border-4 ${active === w.category ? "border-[#f97316]" : "border-transparent"}`}>
            <img src={w.image} alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-0 flex items-end bg-gradient-to-t from-[#07121f]/90 to-transparent p-3 text-left text-sm font-bold text-white">{w.title}</span>
          </button>
        ))}
      </div>
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-wrap items-center gap-2">
          {["All", ...new Set(data.map(categoryName))].map((name) => (
            <button key={name} type="button" onClick={() => setParams(name === "All" ? {} : { category: name })}
              className={`rounded px-4 py-2 text-sm font-semibold ${active === name ? "bg-[#002855] text-white" : "border text-[#002855]"}`}>{name}</button>
          ))}
          <input aria-label="Search courses" placeholder="Search courses" value={search} onChange={(e) => setSearch(e.target.value)}
            className="ml-auto w-full rounded border px-4 py-2 text-sm sm:w-64" />
        </div>
        <div className="mt-4"><Problem text={error} /></div>
        {!error && shown.length === 0 && <p className="py-12 text-center text-slate-500">No courses to show yet.</p>}
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map((c) => <CourseCard key={c.id} course={c} />)}</div>
      </div>
      <section className="bg-[#f4f2ee] s-section">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 lg:grid-cols-2">
          <img src="/site/kid.jpg" alt="" loading="lazy" className="mx-auto max-h-[24rem] rounded-md object-cover" />
          <div>
            <Heading title="Not sure which course to pick?" note="Tell us the age, level and goal. We will suggest where to start." />
            <Link to="/contact-us" className="mt-6 inline-block rounded bg-[#002855] px-6 py-3 font-bold text-white">Ask us</Link>
          </div>
        </div>
      </section>
      <Faq items={FAQ.slice(0, 4)} />
      <CtaBand />
    </SiteLayout>
  );
}

export function CourseDetail() {
  const { id } = useParams();
  const { data, error } = useData<SiteCourse[]>("/api/public/courses", []);
  const course = data.find((c) => String(c.id) === id);

  return (
    <SiteLayout>
      <PageHead title={course?.title ?? "Course"} note={course ? categoryName(course) : ""} image={WORLDS.find((w) => course && w.category === categoryName(course))?.image} />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <Problem text={error} />
          {course && courseImage(course) && <img src={courseImage(course)} alt="" className="w-full rounded-md object-cover" />}
          <p className="mt-6 whitespace-pre-line leading-relaxed">{course?.description}</p>
          {!course && data.length > 0 && <p>This course is not available. <Link to="/our-courses" className="text-[#f97316]">See all courses</Link></p>}
        </div>
        {course && (
          <aside className="h-fit space-y-3 rounded-md border p-6 shadow-sm">
            {SHOW_FEES && Number(course.fee) > 0 && <p className="text-3xl font-black text-[#002855]">${Number(course.fee)}</p>}
            <p className="text-sm">{[course.level, course.duration].filter(Boolean).join(" · ")}</p>
            <Link to={`/trial?course=${course.id}`} className="block rounded bg-[#f97316] py-3 text-center font-bold text-[#1a0d02]">Book a free trial</Link>
            <Link to="/register" className="block rounded bg-[#002855] py-3 text-center font-bold text-white">Register</Link>
          </aside>
        )}
      </div>
      <ClassStages />
      {course && data.filter((c) => c.id !== course.id && categoryName(c) === categoryName(course)).length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-20">
          <Heading title="Similar courses" />
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.filter((c) => c.id !== course.id && categoryName(c) === categoryName(course)).slice(0, 3).map((c) => <CourseCard key={c.id} course={c} />)}
          </div>
        </section>
      )}
      <Faq items={FAQ.slice(0, 5)} />
      <CtaBand />
    </SiteLayout>
  );
}
