import { Link } from "react-router-dom";
import { ArrowUpRight, BookOpen, CalendarCheck, Gift, UserRound } from "lucide-react";
import Worlds from "./Worlds";
import TeamGrid from "./TeamGrid";
import SiteLayout from "./SiteLayout";
import CourseCard from "./CourseCard";
import Slider from "./Slider";
import { CountUp, Reveal } from "./Motion";
import { CtaBand, Faq, Heading, Plans, PortalCards, Split, Steps } from "./blocks";
import { FAQ, img, WORLDS } from "./content";
import { type SiteCourse } from "./data";
import { useData } from "../features/shared";

export default function Home() {
  const { data } = useData<SiteCourse[]>("/api/public/courses", []);
  const stats = [
    { icon: BookOpen, value: data.length || 26, label: "courses to choose from" },
    { icon: CalendarCheck, value: WORLDS.length, label: "areas of study" },
    { icon: UserRound, value: 1, label: "teacher for one student" },
    { icon: Gift, value: 3, label: "days of free trial" },
  ];

  return (
    <SiteLayout>
      <Slider />

      <section id="intro" className="s-dark">
        <div className="s-wrap grid grid-cols-2 lg:grid-cols-4">
          {stats.map(({ icon: Icon, value, label }, i) => (
            <div key={label} className="border-white/10 px-4 py-10 text-center lg:border-l lg:first:border-l-0">
              <Reveal delay={i * 100}>
                <Icon className="mx-auto text-[#f97316]" size={30} />
                <p className="s-display mt-3 text-5xl font-semibold text-white"><CountUp to={value} /></p>
                <p className="mt-1 text-sm">{label}</p>
              </Reveal>
            </div>
          ))}
        </div>
      </section>

      <section className="s-wrap s-section">
        <Heading title="Choose what you want to learn" note="Every course is live and one to one." />
        <Worlds />
      </section>

      <PortalCards />

      <Split image={img("about-one")} title="One teacher, one student" note="In a crowded class a quiet learner can fall behind. Here the whole lesson is yours."
        points={["Ask questions the moment you are stuck", "The lesson moves at your pace", "Your teacher records what was covered"]}>
        <Link to="/about-us" className="s-btn s-btn-navy">About Campus 95<ArrowUpRight size={16} /></Link>
      </Split>

      {data.length > 0 && (
        <div className="s-marquee" aria-hidden="true">
          <div>
            {[...data, ...data].map((c, i) => <Link key={i} to={`/our-courses/${c.id}`} tabIndex={-1}>{c.title}</Link>)}
          </div>
        </div>
      )}

      <section className="s-wrap s-section">
        <Heading center title="Monthly fee plans" note="Fee is per student. Your first 3 days are free." />
        <div className="mt-10"><Plans /></div>
      </section>

      <Steps />

      {data.length > 0 && (
        <section className="s-wrap pb-24">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Heading title="Popular courses" />
            <Link to="/our-courses" className="s-link">See all {data.length} courses<ArrowUpRight size={16} /></Link>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{data.slice(0, 6).map((c, i) => <Reveal key={c.id} delay={(i % 3) * 100} className="grid"><CourseCard course={c} /></Reveal>)}</div>
        </section>
      )}

      <section className="s-dark s-section">
        <div className="s-wrap">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-4xl font-semibold">The people you will meet</h2>
            <Link to="/our-team" className="s-link !text-white">Meet the team<ArrowUpRight size={16} /></Link>
          </div>
          <TeamGrid dark />
        </div>
      </section>

      <Faq items={FAQ.slice(0, 5)} />
      <CtaBand />
    </SiteLayout>
  );
}
