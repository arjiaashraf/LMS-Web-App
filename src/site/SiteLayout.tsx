import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowUpRight, Mail, Menu, MessageCircle, X } from "lucide-react";
import { CONTACT, whatsappLink } from "./data";
import { img, WORLDS } from "./content";
import Loader from "./Loader";
import "@fontsource-variable/outfit";
import "@fontsource-variable/figtree";
import "./site.css";

const LINKS = [["Home", "/"], ["Courses", "/our-courses"], ["How it works", "/how-it-works"], ["Fees", "/fees"], ["Our Team", "/our-team"], ["About Us", "/about-us"], ["Contact Us", "/contact-us"]];
const PORTALS: Record<string, string> = { admin: "/admin-dashboard", instructor: "/instructor-dashboard", student: "/student-dashboard" };

// Har page ki pehli cheez bari photo hai: header us ke upar shaffaf, scroll par safed.
export default function SiteLayout({ children, overlay = true }: { children: ReactNode; overlay?: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const user = (() => { try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; } })();
  const portal = user.token ? PORTALS[user.role] : "";
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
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
  const solid = !overlay || scrolled || open;

  const link = ({ isActive }: { isActive: boolean }) =>
    `border-b-2 py-1 text-sm font-semibold transition-colors ${isActive ? "border-[#f97316]" : "border-transparent hover:border-[#f97316]/60"} ${solid ? "text-[#002855]" : "text-white"}`;
  const account = (
    <>
      {!portal && <Link to="/login" className={`px-3 text-sm font-bold ${solid ? "text-[#002855]" : "text-white"}`}>Login</Link>}
      <Link to={portal || "/register"} className={`s-btn !py-2.5 ${solid ? "s-btn-navy" : "s-btn-white"}`}>{portal ? "My portal" : "Register"}<ArrowUpRight size={15} /></Link>
    </>
  );

  return (
    <div className="s-site min-h-screen bg-white">
      <Loader />
      <div className="s-progress" aria-hidden="true" />
      <header className={`${overlay ? "fixed" : "sticky"} inset-x-0 top-0 z-40 transition-colors duration-300 ${solid ? "bg-white shadow-sm" : "bg-transparent"}`}>
        <div className="s-wrap flex items-center justify-between gap-4 py-3">
          <Link to="/" className={`rounded-md px-2 ${solid ? "" : "bg-white"}`}><img src="/campus95-logo.png" alt="Campus 95 - Success Ahead" className="h-14 w-auto" /></Link>
          <nav className="hidden items-center gap-6 xl:flex">
            {LINKS.map(([label, to]) => <NavLink key={to} to={to} end={to === "/"} className={link}>{label}</NavLink>)}
          </nav>
          <div className="hidden items-center gap-2 xl:flex">{account}</div>
          <button type="button" className={`xl:hidden ${solid ? "text-[#002855]" : "text-white"}`} aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <nav className="flex flex-col items-start gap-3 border-t bg-white px-5 py-4 xl:hidden" onClick={() => setOpen(false)}>
            {LINKS.map(([label, to]) => <NavLink key={to} to={to} end={to === "/"} className={link}>{label}</NavLink>)}
            <div className="flex items-center gap-2">{account}</div>
          </nav>
        )}
      </header>

      <main>{children}</main>

      <footer className="s-dark text-sm">
        <div className="s-wrap flex flex-wrap items-center justify-between gap-6 border-b border-white/10 py-12">
          <div className="max-w-md">
            <img src="/campus95-logo.png" alt="Campus 95" className="h-16 w-auto rounded-md bg-white px-3 py-1" />
            <p className="mt-4">Live, one to one online classes in Quran, school subjects, languages and IT.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={`mailto:${CONTACT.email}`} className="s-btn s-btn-line"><Mail size={16} />{CONTACT.email}</a>
            <Link to="/trial" className="s-btn s-btn-white">Start a free trial<ArrowUpRight size={16} /></Link>
          </div>
        </div>
        <div className="s-wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Explore", LINKS],
            ["Courses", WORLDS.map((w) => [w.title, `/our-courses?category=${encodeURIComponent(w.category)}`])],
            ["Your account", [["Student and staff login", "/login"], ["Register", "/register"], ["Free trial", "/trial"]]],
          ].map(([title, items]) => (
            <div key={title as string}>
              <h2 className="!text-base !text-orange-400">{title as string}</h2>
              <ul className="mt-4 space-y-3">
                {(items as string[][]).map(([label, to]) => <li key={to}><Link to={to} className="hover:text-white hover:underline">{label}</Link></li>)}
              </ul>
            </div>
          ))}
          <div>
            <h2 className="!text-base !text-orange-400">Contact</h2>
            <ul className="mt-4 space-y-3"><li>{CONTACT.phone}</li><li>{CONTACT.address}</li><li>Online, all week</li></ul>
          </div>
        </div>
        <p className="s-wrap border-t border-white/10 py-5 text-xs">© {new Date().getFullYear()} Campus 95. All rights reserved.</p>
      </footer>

      <a href={whatsappLink("Assalam o Alaikum, I would like to know about your courses.")} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"
        className="fixed bottom-5 right-5 z-40 rounded-full bg-[#128c4a] p-3.5 text-white shadow-lg">
        <MessageCircle size={22} />
      </a>
    </div>
  );
}

export function PageHead({ title, note, image = img("about-hero") }: { title: string; note: string; image?: string }) {
  return (
    <div className="s-hero s-hero-page">
      <img src={image} alt="" className="s-slide is-on" />
      <div className="s-shade" />
      <div className="s-wrap s-copy relative flex grow flex-col justify-end pb-14 pt-36">
        <p className="text-sm text-slate-200"><Link to="/" className="hover:underline">Home</Link> / {title}</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold sm:text-6xl">{title}</h1>
        <p className="mt-4 max-w-xl text-lg text-slate-100">{note}</p>
      </div>
    </div>
  );
}
