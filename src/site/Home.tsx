import { useState } from "react";
import { Link } from "react-router-dom";
import SiteLayout from "./SiteLayout";
import CourseCard from "./CourseCard";
import Slider from "./Slider";
import Mosaic from "./Mosaic";
import { Reveal } from "./Motion";
import { ClassStages, CtaBand, Faq, Heading, Worlds } from "./blocks";
import { FAQ, INCLUDED, STEPS } from "./content";
import { TEAM, type SiteCourse } from "./data";
import { useData } from "../features/shared";

// Loading screen sirf pehli dafa
function Loader() {
  const [show] = useState(() => {
    try {
      if (sessionStorage.getItem("c95-intro")) return false;
      sessionStorage.setItem("c95-intro", "1");
    } catch { return false; }
    return true;
  });
  if (!show) return null;
  return <div className="s-loader" aria-hidden="true"><img src="/campus95-logo.png" alt="" className="h-20 w-auto rounded-md bg-white px-5 py-2" /><i /></div>;
}

export default function Home() {
  const { data } = useData<SiteCourse[]>("/api/public/courses", []);

  return (
    <SiteLayout overlay>
      <Loader />
      <Slider />

      <section className="s-dark py-16">
        <div className="s-wrap grid gap-10 md:grid-cols-[1.2fr_1fr_1fr_1fr]">
          <h2 className="text-3xl font-semibold">What every class includes</h2>
          {INCLUDED.map(([title, text], i) => (
            <Reveal key={title} delay={i * 100}>
              <div className="border-t-2 border-[#f97316] pt-4"><h3 className="text-xl font-semibold">{title}</h3><p className="mt-2 text-sm">{text}</p></div>
            </Reveal>
          ))}
        </div>
      </section>

      <Mosaic />
      <Worlds />

      {data.length > 0 && (
        <section className="s-wrap pb-24">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Heading title="Our latest courses" />
            <Link to="/our-courses" className="border-b-2 border-[#f97316] font-bold text-[#002855]">See all {data.length} courses</Link>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{data.slice(0, 6).map((c, i) => <Reveal key={c.id} delay={(i % 3) * 100} className="grid"><CourseCard course={c} /></Reveal>)}</div>
        </section>
      )}

      <ClassStages />

      <section className="s-wrap s-section">
        <Heading title="Four steps, in order" />
        <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <Reveal delay={i * 120}>
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#002855] font-bold text-white">{i + 1}</span>
                  <span className="h-px grow bg-slate-300" />
                </div>
                <div className="s-zoomer mt-4 h-52 rounded-md"><img src={step.image} alt="" loading="lazy" className="h-full w-full object-cover" /></div>
                <h3 className="mt-4 text-2xl font-semibold text-[#002855]">{step.title}</h3>
                <p>{step.text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      <section className="s-dark s-section">
        <div className="s-wrap">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-4xl font-semibold">The people you will meet</h2>
            <Link to="/our-team" className="border-b-2 border-[#f97316] font-bold text-white">Meet the team</Link>
          </div>
          <ul className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {TEAM.map((person) => (
              <li key={person.name}>
                <div className="s-zoomer rounded-md"><img src={person.photo} alt={person.name} loading="lazy" className="aspect-square w-full object-cover" /></div>
                <p className="mt-3 text-lg font-bold text-white">{person.name}</p><p className="text-sm text-orange-300">{person.role}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Faq items={FAQ.slice(0, 5)} />
      <CtaBand />
    </SiteLayout>
  );
}
