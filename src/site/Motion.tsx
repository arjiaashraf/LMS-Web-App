import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

// Element screen par aaye to true
function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (!ref.current || seen) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { rootMargin: "0px 0px -40px 0px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}

// Scroll karne par content aahista se upar aata hai
export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  const style: CSSProperties = { transitionDelay: `${delay}ms` };
  return <div ref={ref} style={style} className={`s-reveal ${seen ? "is-in" : ""} ${className}`}>{children}</div>;
}

export function CountUp({ to }: { to: number }) {
  const [ref, seen] = useSeen<HTMLSpanElement>();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!seen) return;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 1400);
      setValue(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [seen, to]);
  return <span ref={ref}>{value}</span>;
}
