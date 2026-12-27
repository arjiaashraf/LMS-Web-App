import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

// Scroll karne par content aahista se upar aata hai
export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (!ref.current || shown) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setShown(true), { rootMargin: "0px 0px -40px 0px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [shown]);

  const style: CSSProperties = { transitionDelay: `${delay}ms` };
  return <div ref={ref} style={style} className={`s-reveal ${shown ? "is-in" : ""} ${className}`}>{children}</div>;
}
