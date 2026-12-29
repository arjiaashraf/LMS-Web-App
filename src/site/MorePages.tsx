import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import SiteLayout, { PageHead } from "./SiteLayout";
import { CtaBand, Faq, Heading, Plans, Split, Steps } from "./blocks";
import { FAQ, img, MODULES } from "./content";
import { categoryName, feeLabel, type SiteCourse } from "./data";
import { useData } from "../features/shared";

export function HowItWorks() {
  return (
    <SiteLayout>
      <PageHead title="How it works" headline="From booking to your monthly report" note="From booking a class to reading the monthly report." image={img("how-hero")} />
      <nav aria-label="On this page" className="border-b border-slate-200 bg-white">
        <div className="s-wrap flex gap-6 overflow-x-auto py-4 text-sm font-semibold text-[#002855]">
          {MODULES.map((m) => <a key={m.id} href={`#${m.id}`} className="whitespace-nowrap border-b-2 border-transparent hover:border-[#f97316]">{m.name}</a>)}
        </div>
      </nav>
      <Steps />
      {MODULES.map((m, i) => (
        <div key={m.id} id={m.id} className="scroll-mt-24">
          <Split image={m.image} title={m.title} note={m.text} points={m.points} flip={i % 2 === 1} tone={i % 2 === 0 ? "" : "s-dark s-on-dark"} />
        </div>
      ))}
      <Faq />
      <CtaBand />
    </SiteLayout>
  );
}

export function Fees() {
  const { data } = useData<SiteCourse[]>("/api/public/courses", []);
  const groups = [...new Set(data.map(categoryName))];
  return (
    <SiteLayout>
      <PageHead title="Fees and plans" headline="Simple monthly fees" note="Simple monthly fees, with 3 free days before you decide." image={img("headphones")} />
      <section className="s-wrap s-section">
        <Heading center title="Choose your plan" note="Fee is in US dollars, per student, per month. Pick how many classes you want each week." />
        <div className="mt-10"><Plans /></div>
      </section>
      {groups.length > 0 && (
        <section className="s-dark s-section">
          <div className="s-wrap">
            <Heading title="Fee for every course" />
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {groups.map((group) => (
                <div key={group} className="rounded-2xl bg-white p-6">
                  <h3 className="text-xl font-semibold text-[#002855]">{group}</h3>
                  <ul className="mt-3">
                    {data.filter((c) => categoryName(c) === group).map((c) => (
                      <li key={c.id} className="border-t border-slate-100">
                        <Link to={`/our-courses/${c.id}`} className="flex justify-between gap-3 py-2.5 hover:text-[#f97316]">
                          <span>{c.title}</span><b className="whitespace-nowrap text-[#002855]">{feeLabel(c) || "Ask us"}</b>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      <section className="s-wrap s-section grid gap-10 lg:grid-cols-2">
        <div>
          <Heading title="How payment works" note="You pay only if you decide to continue after the trial." />
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/trial" className="s-btn s-btn-main">Book a free trial<ArrowUpRight size={16} /></Link>
            <Link to="/contact-us" className="s-btn s-btn-navy">Ask about fees</Link>
          </div>
        </div>
        <ol className="space-y-4">
          {["Book the free trial and attend 3 days", "We create your portal login and invoice", "Pay, then upload the payment proof in the portal", "You receive your receipt after verification"].map((line, i) => (
            <li key={line} className="s-card s-card-row !p-4"><span className="s-icon s-display text-lg font-semibold">{i + 1}</span>{line}</li>
          ))}
        </ol>
      </section>
      <Faq items={FAQ.slice(0, 6)} />
      <CtaBand />
    </SiteLayout>
  );
}
