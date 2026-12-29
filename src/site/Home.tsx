import { Link } from "react-router-dom";
import { ArrowUpRight, BookOpen, CalendarCheck, Gift, GraduationCap, UserRound } from "lucide-react";
import Worlds from "./Worlds";
import SiteLayout from "./SiteLayout";
import Slider from "./Slider";
import { CountUp, Reveal } from "./Motion";
import { CtaBand, Faq, Heading, Plans, PortalCards, Split, Steps } from "./blocks";
import { FAQ, img, WORLDS } from "./content";
import { type SiteCourse } from "./data";
import { useData } from "../features/shared";

export default function Home() {
  const { data } = useData<SiteCourse[]>("/api/public/courses", []);
  const stats = [
    { icon: GraduationCap, value: 25, suffix: "k+", label: "students enrolled" },
    { icon: BookOpen, value: data.length || 26, label: "courses to choose from" },
    { icon: CalendarCheck, value: WORLDS.length, label: "areas of study" },
    { icon: UserRound, value: 1, label: "teacher for one student" },
    { icon: Gift, value: 3, label: "days of free trial" },
  ];

  return (
    <SiteLayout>
      <Slider />

      <section id="intro" className="s-dark">
        <div className="s-wrap grid grid-cols-2 lg:grid-cols-5">
          {stats.map(({ icon: Icon, value, suffix, label }, i) => (
            <div key={label} className="s-stat border-white/10 px-4 py-10 text-center lg:border-l lg:first:border-l-0 max-lg:first:col-span-2">
              <Reveal delay={i * 100}>
                <Icon className="mx-auto text-[#f97316]" size={30} />
                <p className="s-display mt-3 text-5xl font-semibold text-white"><CountUp value={value} />{suffix}</p>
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

      <Split image={img("learn-headphones")} title="One teacher, one student" note="In a crowded class a quiet learner can fall behind. Here the whole lesson is yours."
        points={["Ask questions the moment you are stuck", "The lesson moves at your pace", "Your teacher records what was covered"]}>
        <Link to="/about-us" className="s-btn s-btn-navy">About Campus 95<ArrowUpRight size={16} /></Link>
      </Split>

      <section className="s-dark s-section">
        <div className="s-wrap">
        <Heading center title="Monthly fee plans" note="Fee is per student. Your first 3 days are free." />
        <div className="mt-10"><Plans /></div>
        </div>
      </section>

      <Steps tone="s-soft" />

      <Faq items={FAQ.slice(0, 5)} />
      <CtaBand />
    </SiteLayout>
  );
}
