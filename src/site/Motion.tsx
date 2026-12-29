import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

// Screen par aate hi true ho jata hai (sirf ek dafa)
function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const element = ref.current;
    if (!element || seen) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { rootMargin: "0px 0px -8% 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}

// Scroll karte hue narmi se upar aata hai. stagger: andar ki cheezein bari bari aati hain.
export function Reveal({ children, className = "", delay = 0, stagger = false, from = "up" }: {
  children: ReactNode; className?: string; delay?: number; stagger?: boolean; from?: "up" | "left" | "right";
}) {
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} style={{ "--d": `${delay}ms` } as CSSProperties}
      className={`${stagger ? "s-stagger" : `s-reveal s-from-${from}`} ${seen ? "is-in" : ""} ${className}`}>{children}</div>
  );
}

// Number 0 se ginti karta hua apni value tak jata hai
export function CountUp({ value }: { value: number }) {
  const [ref, seen] = useInView<HTMLSpanElement>();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!seen) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const part = Math.min(1, (now - start) / 1600);
      setShown(Math.round(value * (1 - (1 - part) ** 3)));
      if (part < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seen, value]);
  return <span ref={ref} aria-label={String(value)}>{shown}</span>;
}
