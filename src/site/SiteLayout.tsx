import { useEffect, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, Mail, Menu, MessageCircle, Phone, X } from "lucide-react";
import { CONTACT, whatsappLink } from "./data";
import Loader from "./Loader";
import "@fontsource-variable/outfit";
import "@fontsource-variable/figtree";
import "./site.css";

const LINKS = [["Home", "/"], ["Courses", "/our-courses"], ["How it works", "/how-it-works"], ["Fees", "/fees"], ["Our Team", "/our-team"], ["About Us", "/about-us"], ["Contact Us", "/contact-us"]];
const PORTALS: Record<string, string> = { admin: "/admin-dashboard", instructor: "/instructor-dashboard", student: "/student-dashboard" };

// Link dabane par page narmi se upar jata hai. Visitor khud scroll kare to ruk jata hai.
let gliding = 0;
const stopGlide = () => { cancelAnimationFrame(gliding); gliding = 0; };
function glideTop() {
  stopGlide();
  const from = window.scrollY;
  if (!from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return window.scrollTo({ top: 0, behavior: "instant" });
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - start) / 900));
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    window.scrollTo({ top: from * (1 - eased), behavior: "instant" });
    gliding = t < 1 ? requestAnimationFrame(step) : 0;
  };
  gliding = requestAnimationFrame(step);
}
window.addEventListener("wheel", stopGlide, { passive: true });
window.addEventListener("touchstart", stopGlide, { passive: true });

// Logo har jagah apne asli rangon mein; gehre hisse par sirf bareek safed kinara lagta hai.
export default function SiteLayout({ children, overlay = true }: { children: ReactNode; overlay?: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const user = (() => { try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; } })();
  const portal = user.token ? PORTALS[user.role] : "";
  useEffect(() => { if (!gliding) window.scrollTo({ top: 0, behavior: "instant" }); }, [pathname]);
  // Usi page ka link dobara dabane par bhi upar le jao (warna lagta hai link kaam nahi kar raha)
  const toTop = (e: MouseEvent) => {
    if ((e.target as Element).closest('a[href^="/"]')) glideTop();
  };
  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 30);
      const room = document.documentElement.scrollHeight - window.innerHeight;
      document.documentElement.style.setProperty("--read", room > 0 ? String(window.scrollY / room) : "0");
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  // Upar: header shaffaf. Scroll par: halka dhundla safed (reference website jaisa).
  const solid = !overlay || scrolled || open;
  const link = ({ isActive }: { isActive: boolean }) => `s-navlink ${isActive ? "is-active" : ""}`;
  const account = (
    <>
      {!portal && <Link to="/login" className="s-navlink">Login</Link>}
      <Link to={portal || "/register"} className="s-btn s-btn-main !px-4 !py-2">{portal ? "My portal" : "Register"}<ArrowUpRight size={15} /></Link>
    </>
  );

  return (
    <div className="s-site min-h-screen bg-white">
      <Loader />
      <div className="s-progress" aria-hidden="true" />
      <header onClick={toTop} className={`s-header ${overlay ? "fixed" : "sticky"} ${solid ? "is-solid" : ""}`}>
        <div className="s-wrap flex items-center gap-4 py-4">
          <Link to="/" className="s-logo"><img src="/campus95-logo.png" alt="Campus 95 - Success Ahead" className="h-16 w-auto" /></Link>
          <nav className="ml-auto hidden items-center gap-7 xl:flex">
            {LINKS.map(([label, to]) => <NavLink key={to} to={to} end={to === "/"} className={link}>{label}</NavLink>)}
          </nav>
          <div className="ml-4 hidden items-center gap-4 xl:flex">{account}</div>
          <button type="button" className="s-navlink ml-auto xl:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <nav className="flex flex-col items-start gap-3 border-t border-slate-200 px-5 py-4 xl:hidden" onClick={() => setOpen(false)}>
            {LINKS.map(([label, to]) => <NavLink key={to} to={to} end={to === "/"} className={link}>{label}</NavLink>)}
            <div className="flex items-center gap-4">{account}</div>
          </nav>
        )}
      </header>

      <main>{children}</main>

      <footer className="s-footer text-sm" onClick={toTop}>
        <div className="s-wrap grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.3fr]">
          <div>
            <Link to="/" className="s-logo inline-block"><img src="/campus95-logo.png" alt="Campus 95 - Success Ahead" className="h-20 w-auto" /></Link>
            <p className="mt-5 max-w-xs">Your own teacher, one to one, from your home.</p>
            <h2 className="s-foot-title mt-7">Office</h2>
            <p className="mt-2">{CONTACT.address}</p>
            <p className="mt-4"><a href={`mailto:${CONTACT.email}`} className="text-white">{CONTACT.email}</a></p>
            <p className="mt-1"><a href={`tel:${CONTACT.phone.replace(/[^+\d]/g, "")}`}>{CONTACT.phone}</a></p>
          </div>
          {[
            ["For students", [["Book a free trial", "/trial"], ["Student and staff login", "/login"], ["Register", "/register"], ["Fees", "/fees"], ["How it works", "/how-it-works"]]],
            ["Explore", [["Home", "/"], ["Courses", "/our-courses"], ["Our Team", "/our-team"], ["About Us", "/about-us"], ["Contact Us", "/contact-us"]]],
          ].map(([title, items]) => (
            <div key={title as string}>
              <h2 className="s-foot-title">{title as string}</h2>
              <ul className="mt-5 space-y-3">
                {(items as string[][]).map(([label, to]) => <li key={to}><Link to={to} className="s-foot-link">{label}</Link></li>)}
              </ul>
            </div>
          ))}
          <div>
            <h2 className="s-foot-title">Get in touch</h2>
            <div className="mt-5 flex gap-3">
              <a className="s-round" href={whatsappLink("Assalam o Alaikum, I have a question.")} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><MessageCircle size={17} /></a>
              <a className="s-round" href={`mailto:${CONTACT.email}`} aria-label="Email"><Mail size={17} /></a>
              <a className="s-round" href={`tel:${CONTACT.phone.replace(/[^+\d]/g, "")}`} aria-label="Call"><Phone size={17} /></a>
            </div>
            <h2 className="s-foot-title mt-8">Not sure where to start?</h2>
            <p className="mt-3">Tell us the age, level and goal. We will suggest a course.</p>
            <Link to="/contact-us" className="s-btn s-btn-main mt-4 !py-2.5">Ask us<ArrowRight size={15} /></Link>
          </div>
        </div>
        <div className="s-wrap flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-6 pr-20 text-xs">
          <p>© {new Date().getFullYear()} Campus 95. All rights reserved.</p>
          <button type="button" onClick={glideTop} className="s-foot-link !inline-flex items-center gap-2 whitespace-nowrap text-sm">Back to top<ArrowUp size={15} /></button>
        </div>
      </footer>

      <a href={whatsappLink("Assalam o Alaikum, I would like to know about your courses.")} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"
        className="fixed bottom-5 right-5 z-40 rounded-full bg-[#128c4a] p-3.5 text-white shadow-lg">
        <MessageCircle size={22} />
      </a>
    </div>
  );
}

// Har page ka hero poori screen ka hai, lekin har ek ka layout alag (layout prop).
export function PageHead({ title, headline, note, image, layout, children }: {
  title: string; headline?: string; note: string; image?: string; layout: string; children?: ReactNode;
}) {
  return (
    <div className={`s-hero s-hero-page s-l-${layout} ${image ? "" : "s-hero-plain"}`}>
      {image && <><img src={image} alt="" className="s-slide is-on" /><div className="s-shade" /></>}
      <div className="s-wrap s-hero-body relative">
        <div className="s-hero-text">
          <p className="s-eyebrow">{title}</p>
          <h1 className="mt-5 text-4xl font-semibold sm:text-6xl">
            {(headline ?? title).split(" ").map((word, i) => <span key={i} className="s-word" style={{ animationDelay: `${0.25 + i * 0.09}s` }}>{word}{" "}</span>)}
          </h1>
          <p className="s-hero-note mt-5 text-lg text-slate-200">{note}</p>
        </div>
        {children && <div className="s-hero-extra">{children}</div>}
      </div>
      <a href="#more" aria-label="Scroll down" className="s-down" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: window.innerHeight - 80, behavior: "smooth" }); }}><ArrowDown size={18} /></a>
    </div>
  );
}
