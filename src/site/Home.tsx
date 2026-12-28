import { Link } from "react-router-dom";
import { ArrowUpRight, BookOpen, CalendarCheck, Gift, UserRound } from "lucide-react";
import SiteLayout from "./SiteLayout";
import CourseCard from "./CourseCard";
import Slider from "./Slider";
import Photo from "./Photo";
import { CountUp, Reveal } from "./Motion";
import { CtaBand, Faq, Heading, Plans, PortalCards, Split, Steps } from "./blocks";
import { FAQ, img, WORLDS } from "./content";
import { courseImage, TEAM, type SiteCourse } from "./data";
import { useData } from "../features/shared";

export default function Home() {
  const { data } = useData<SiteCourse[]>("/api/public/courses", []);
  const stats = [
    { icon: BookOpen, value: data.length || 26, label: "courses to choose from" },
    { icon: CalendarCheck, value: WORLDS.length, label: "areas of study" },
    { icon: UserRound, value: 1, label: "teacher for one student" },
    { icon: Gift, value: 3, label: "days of free trial" },
  ];
  const strip = data.filter((c) => courseImage(c)).slice(0, 14);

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
        <div className="mt-10 grid gap-4 md:grid-cols-6">
          {WORLDS.map((w, i) => (
            <Reveal key={w.category} delay={(i % 3) * 100} className={`grid ${i < 2 ? "md:col-span-3" : "md:col-span-2"}`}>
              <Link to={`/our-courses?category=${encodeURIComponent(w.category)}`} className={`s-tile ${i < 2 ? "h-96" : "h-72"}`}>
                <img src={w.image} alt="" loading="lazy" />
                <span className="s-shade" />
                <span className="relative mt-auto block p-6 text-white">
                  <span className="s-display block text-2xl font-semibold sm:text-3xl">{w.title}</span>
                  <span className="s-tile-more">{w.text}</span>
                  <span className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-orange-300">View courses<ArrowUpRight size={16} /></span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <PortalCards />

      <Split image={img("about-one")} title="One teacher, one student" note="In a crowded class a quiet learner can fall behind. Here the whole lesson is yours."
        points={["Ask questions the moment you are stuck", "The lesson moves at your pace", "Your teacher records what was covered"]}>
        <Link to="/about-us" className="s-btn s-btn-navy">About Campus 95<ArrowUpRight size={16} /></Link>
      </Split>

      {strip.length > 0 && (
        <div className="s-marquee" aria-hidden="true">
          <div>
            {[...strip, ...strip].map((c, i) => (
              <Link key={i} to={`/our-courses/${c.id}`} tabIndex={-1}><img src={courseImage(c)} alt="" loading="lazy" /><span>{c.title}</span></Link>
            ))}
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
          <ul className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {TEAM.map((person) => (
              <li key={person.name}>
                <Photo src={person.photo} alt={person.name} className="aspect-[4/5] w-full" />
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
