import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { viewerZone } from "../utils/localTime";

type Props = {
  badge: string;
  headline: string;
  subtitle: string;
  children: ReactNode;
};

const timeIn = (value: Date, timeZone?: string) =>
  value.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone });

// Dunya bhar ke students ke liye: unka time aur Pakistan ka time
function Clocks() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <dl className="grid max-w-md grid-cols-2 divide-x divide-white/15 border-y border-white/15">
      <div className="py-4 pr-4">
        <dt className="text-xs text-slate-300">Your time · {viewerZone()}</dt>
        <dd className="mt-1 text-2xl font-bold tabular-nums">{timeIn(now)}</dd>
      </div>
      <div className="py-4 pl-4">
        <dt className="text-xs text-slate-300">Campus time · Pakistan</dt>
        <dd className="mt-1 text-2xl font-bold tabular-nums text-orange-300">
          {timeIn(now, "Asia/Karachi")}
        </dd>
      </div>
    </dl>
  );
}

export default function AuthFrame({ badge, headline, subtitle, children }: Props) {
  return (
    <div className="c95-app relative grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <a href="/" className="absolute right-3 top-3 z-10 rounded-full border border-[#002855]/30 bg-white px-3 py-1.5 text-xs sm:right-4 sm:top-4 sm:px-4 sm:py-2 sm:text-sm font-bold text-[#002855] shadow-sm hover:bg-orange-50">
        ← Back to website
      </a>
      <section className="c95-sidebar relative flex flex-col justify-between gap-8 overflow-hidden px-6 py-8 text-white sm:px-12 lg:py-12">
        <img src="/site/img/about-values.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-[#07121f]/95 via-[#002855]/88 to-[#07121f]/70" />
        {/* Bara "95" brand ka nishaan */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-6 select-none text-[16rem] font-black leading-none tracking-tighter text-transparent sm:text-[24rem]"
          style={{ WebkitTextStroke: "2px rgba(249,115,22,0.35)" }}
        >
          95
        </span>

        <a href="/" title="Campus 95 website" className="relative w-fit rounded-2xl bg-white px-5 py-3">
          <img src="/campus95-logo.png" alt="Campus 95 - Success Ahead" className="h-20 w-auto object-contain" />
        </a>

        <div className="relative max-w-xl space-y-4">
          <p className="text-sm font-semibold text-orange-300">{badge}</p>
          <h2 className="text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">{headline}</h2>
          <p className="max-w-md text-slate-300">{subtitle}</p>
          <a href="/trial" className="inline-block rounded-lg bg-[#f97316] px-5 py-3 font-bold text-[#1a0d02] hover:bg-orange-400">
            Book a free trial
          </a>
        </div>

        <div className="relative hidden sm:block">
          <Clocks />
        </div>
      </section>

      <section className="flex items-center justify-center bg-white px-6 py-10 sm:px-12">
        <div className="c95-anim-in w-full max-w-md">{children}</div>
      </section>
    </div>
  );
}
