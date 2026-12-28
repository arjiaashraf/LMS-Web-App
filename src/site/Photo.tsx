import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Expand, X } from "lucide-react";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Photo apni jagah se barh kar poori screen par khulti hai, band karne par wapas jati hai.
function Zoom({ src, alt, from, onClose }: { src: string; alt: string; from: DOMRect; onClose: () => void }) {
  const picture = useRef<HTMLImageElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const closing = useRef(false);

  const fly = (reverse: boolean) => {
    const el = picture.current;
    if (!el || calm()) return null;
    const to = el.getBoundingClientRect();
    if (!to.width) return null;
    const start = `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})`;
    const frames = [{ transform: start }, { transform: "none" }];
    back.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, direction: reverse ? "reverse" : "normal", fill: "both" });
    return el.animate(frames, { duration: 550, easing: "cubic-bezier(.7, 0, .2, 1)", direction: reverse ? "reverse" : "normal", fill: "both" });
  };
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const animation = fly(true);
    if (animation) animation.onfinish = onClose;
    else onClose();
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = ""; };
  });

  return createPortal(
    <div className="s-zoom" role="dialog" aria-modal="true" aria-label={alt || "Photo"} onClick={close}>
      <div ref={back} className="s-zoom-back" />
      <img ref={picture} src={src} alt={alt} onLoad={() => void fly(false)} />
      <button type="button" autoFocus aria-label="Close photo" className="absolute right-5 top-5 rounded-full bg-white p-3 text-[#0a1424]"><X size={20} /></button>
    </div>,
    document.body,
  );
}

// Website ki har photo: scroll par parde ki tarah khulti hai, click par bari hoti hai.
export default function Photo({ src, alt = "", className = "" }: { src: string; alt?: string; className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === "undefined");
  const [from, setFrom] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!ref.current || seen) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { rootMargin: "0px 0px -60px 0px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [seen]);

  return (
    <>
      <button ref={ref} type="button" aria-label={`Open photo${alt ? `: ${alt}` : ""}`} onClick={() => setFrom(ref.current!.getBoundingClientRect())}
        className={`s-photo ${seen ? "is-in" : ""} ${className}`}>
        <img src={src} alt={alt} loading="lazy" />
        <span aria-hidden="true"><Expand size={16} /></span>
      </button>
      {from && <Zoom src={src} alt={alt} from={from} onClose={() => setFrom(null)} />}
    </>
  );
}
