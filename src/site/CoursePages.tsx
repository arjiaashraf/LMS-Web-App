import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import SiteLayout, { PageHead } from "./SiteLayout";
import CourseCard from "./CourseCard";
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
      <PageHead title="Courses" note="Pick a course and try it free for 3 days." />
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-wrap items-center gap-2">
          {["All", ...new Set(data.map(categoryName))].map((name) => (
            <button key={name} type="button" onClick={() => setParams(name === "All" ? {} : { category: name })}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${active === name ? "bg-[#002855] text-white" : "border text-[#002855]"}`}>{name}</button>
          ))}
          <input aria-label="Search courses" placeholder="Search courses" value={search} onChange={(e) => setSearch(e.target.value)}
            className="ml-auto w-full rounded-full border px-4 py-2 text-sm sm:w-64" />
        </div>
        <div className="mt-4"><Problem text={error} /></div>
        {!error && shown.length === 0 && <p className="py-12 text-center text-slate-500">No courses to show yet.</p>}
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map((c) => <CourseCard key={c.id} course={c} />)}</div>
      </div>
    </SiteLayout>
  );
}

export function CourseDetail() {
  const { id } = useParams();
  const { data, error } = useData<SiteCourse[]>("/api/public/courses", []);
  const course = data.find((c) => String(c.id) === id);

  return (
    <SiteLayout>
      <PageHead title={course?.title ?? "Course"} note={course ? categoryName(course) : ""} />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <Problem text={error} />
          {course && courseImage(course) && <img src={courseImage(course)} alt="" className="w-full rounded-2xl object-cover" />}
          <p className="mt-6 whitespace-pre-line leading-relaxed">{course?.description}</p>
          {!course && data.length > 0 && <p>This course is not available. <Link to="/our-courses" className="text-[#f97316]">See all courses</Link></p>}
        </div>
        {course && (
          <aside className="h-fit space-y-3 rounded-2xl border p-6 shadow-sm">
            {SHOW_FEES && Number(course.fee) > 0 && <p className="text-3xl font-black text-[#002855]">${Number(course.fee)}</p>}
            <p className="text-sm">{[course.level, course.duration].filter(Boolean).join(" · ")}</p>
            <Link to={`/trial?course=${course.id}`} className="block rounded-xl bg-[#f97316] py-3 text-center font-bold text-[#1a0d02]">Book a free trial</Link>
            <Link to="/register" className="block rounded-xl bg-[#002855] py-3 text-center font-bold text-white">Register</Link>
          </aside>
        )}
      </div>
    </SiteLayout>
  );
}
