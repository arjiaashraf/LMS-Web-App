import { useEffect, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import SiteLayout, { PageHead } from "./SiteLayout";
import { applySeo } from "./apply-seo";
import CourseCard from "./CourseCard";
import { CtaBand, Faq, Split, Steps } from "./blocks";
import { FAQ, img, WORLDS } from "./content";
import { Reveal } from "./Motion";
import { categoryName, courseImage, coursePlan, type SiteCourse } from "./data";
import { Problem, useData } from "../features/shared";

export default function CourseList() {
  const { data, error } = useData<SiteCourse[]>("/api/public/courses", []);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const { hash, key } = useLocation();
  const loaded = data.length > 0;
  useEffect(() => {
    if (hash !== "#list") return;
    const timer = setTimeout(() => document.getElementById("course-list")?.scrollIntoView(), 80);
    return () => clearTimeout(timer);
  }, [hash, key, loaded]);
  const active = params.get("category") || "All";
  const shown = data.filter((c) => (active === "All" || categoryName(c) === active) && c.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <SiteLayout>
      <PageHead title="Courses" headline="Find the right course" note="Pick a course and try it free for 3 days." image={img("courses-page")} layout="courses">
        <div className="s-orbit">
          {WORLDS.map((w, i) => (
            <button key={w.category} type="button" style={{ animationDelay: `${i * -1.3}s` }}
              onClick={() => { setParams({ category: w.category }); document.getElementById("course-list")?.scrollIntoView(); }}>{w.title}</button>
          ))}
        </div>
      </PageHead>
      <div id="course-list" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-10">
        <Reveal stagger className="s-chips flex flex-wrap items-center gap-2">
          {["All", ...new Set(data.map(categoryName))].map((name) => (
            <button key={name} type="button" onClick={() => setParams(name === "All" ? {} : { category: name })}
              aria-pressed={active === name} className="s-chip">{name}</button>
          ))}
          <input aria-label="Search courses" placeholder="Search courses" value={search} onChange={(e) => setSearch(e.target.value)}
            className="ml-auto w-full rounded-full border px-4 py-2 text-sm sm:w-64" />
        </Reveal>
        <div className="mt-4"><Problem text={error} /></div>
        {!error && shown.length === 0 && <p className="py-12 text-center text-slate-500">No courses to show yet.</p>}
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map((c, i) => <Reveal key={c.id} delay={(i % 3) * 110} className="grid"><CourseCard course={c} /></Reveal>)}</div>
      </div>
      <Split image={img("courses-help")} title="Not sure which course to pick?" note="Tell us the age, level and goal. We will suggest where to start." tone="s-dark s-on-dark">
        <Link to="/contact-us" className="s-btn s-btn-navy">Ask us</Link>
        <Link to="/fees" className="s-btn s-btn-main">See fee plans</Link>
      </Split>
      <Split image={img("learn-together")} title="A teacher who has time for you" note="Every class is live, with one student." flip
        points={["The teacher starts where you stopped last time", "Mistakes are corrected on the spot", "Lesson and homework are saved in your portal"]} />
      <Faq items={FAQ.slice(0, 4)} />
      <CtaBand />
    </SiteLayout>
  );
}

export function CourseDetail() {
  const { id } = useParams();
  const { data, error } = useData<SiteCourse[]>("/api/public/courses", []);
  const course = data.find((c) => String(c.id) === id);
  useEffect(() => {
    if (course) applySeo(`/our-courses/${course.id}`, `${course.title} Online Class | Campus 95`, `${course.title}: live, one-to-one online classes with a 3 day free trial at Campus 95.`);
  }, [course]);

  return (
    <SiteLayout>
      <PageHead title={course?.title ?? "Course"} note={course ? `${categoryName(course)}. Live, one to one, with 3 free days to try.` : ""} layout="detail">
        <div>
          <div className="flex flex-wrap gap-3">
            <Link to={`/trial?course=${course?.id ?? ""}`} className="s-btn s-btn-main">Book a free trial</Link>
            <Link to="/our-courses" className="s-btn s-btn-line">All courses</Link>
          </div>
        </div>
        {course && courseImage(course) && <img src={courseImage(course)} alt={course.title} className="s-hero-card" />}
      </PageHead>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <Problem text={error} />
          <p className="whitespace-pre-line text-lg leading-relaxed">{course?.description}</p>
          {!course && data.length > 0 && <p>This course is not available. <Link to="/our-courses" className="text-[#f97316]">See all courses</Link></p>}
        </div>
        {course && (
          <aside className="h-fit space-y-3 rounded-md border p-6 shadow-sm">
            {coursePlan(course) ? (
              <div>
                <h2 className="text-lg font-semibold text-[#002855]">Monthly fee</h2>
                <p className="text-sm text-slate-500">Live one to one, {coursePlan(course)!.length} each class</p>
                <ul className="mt-2">
                  {coursePlan(course)!.options.map((o) => (
                    <li key={o.days} className="flex items-baseline justify-between gap-3 border-t py-2.5">
                      <span>{o.days} sessions a week</span>
                      <b className="whitespace-nowrap text-xl text-[#002855]">${o.price}</b>
                    </li>
                  ))}
                </ul>
              </div>
            ) : <p className="text-3xl font-semibold text-[#002855]">Ask us for the fee</p>}
            <p className="text-sm">{[course.level, course.duration].filter(Boolean).join(" · ")}</p>
            <Link to={`/trial?course=${course.id}`} className="block rounded bg-[#f97316] py-3 text-center font-bold text-[#1a0d02]">Book a free trial</Link>
            <Link to="/register" className="block rounded bg-[#002855] py-3 text-center font-bold text-white">Register</Link>
          </aside>
        )}
      </div>
      <Steps />
      {course && data.filter((c) => c.id !== course.id && categoryName(c) === categoryName(course)).length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-4">
          <h2 className="s-h2">Similar courses</h2>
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
