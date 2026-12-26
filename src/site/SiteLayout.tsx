import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Mail, MapPin, Menu, MessageCircle, Phone, X } from "lucide-react";
import { CONTACT, whatsappLink } from "./data";
import "./site.css";

const LINKS = [["Home", "/"], ["Courses", "/our-courses"], ["Our Team", "/our-team"], ["About Us", "/about-us"], ["Contact Us", "/contact-us"]];
const PORTALS: Record<string, string> = { admin: "/admin-dashboard", instructor: "/instructor-dashboard", student: "/student-dashboard" };

export default function SiteLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const user = (() => { try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; } })();
  const portal = user.token ? PORTALS[user.role] : "";
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  const link = ({ isActive }: { isActive: boolean }) =>
    `border-b-2 py-1 text-sm font-semibold ${isActive ? "border-[#f97316] text-[#f97316]" : "border-transparent text-[#002855] hover:text-[#f97316]"}`;
  const account = portal ? (
    <Link to={portal} className="rounded-lg bg-[#002855] px-4 py-2 text-sm font-bold text-white">My portal</Link>
  ) : (
    <>
      <Link to="/login" className="rounded-lg border border-[#002855]/30 px-4 py-2 text-sm font-bold text-[#002855]">Login</Link>
      <Link to="/register" className="rounded-lg bg-[#002855] px-4 py-2 text-sm font-bold text-white">Register</Link>
    </>
  );

  return (
    <div className="min-h-screen bg-white text-slate-700">
      <div className="bg-[#002855] text-xs text-slate-200">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-1 px-4 py-2">
          <a className="flex items-center gap-1.5" href={`tel:${CONTACT.phone.replace(/[^+\d]/g, "")}`}><Phone size={13} />{CONTACT.phone}</a>
          <a className="flex items-center gap-1.5" href={`mailto:${CONTACT.email}`}><Mail size={13} />{CONTACT.email}</a>
          <span className="hidden items-center gap-1.5 sm:flex"><MapPin size={13} />{CONTACT.address}</span>
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/"><img src="/campus95-logo.png" alt="Campus 95 - Success Ahead" className="h-16 w-auto" /></Link>
          <nav className="hidden items-center gap-6 lg:flex">
            {LINKS.map(([label, to]) => <NavLink key={to} to={to} end={to === "/"} className={link}>{label}</NavLink>)}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">{account}</div>
          <button type="button" className="text-[#002855] lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <nav className="flex flex-col items-start gap-3 border-t px-4 py-4 lg:hidden" onClick={() => setOpen(false)}>
            {LINKS.map(([label, to]) => <NavLink key={to} to={to} end={to === "/"} className={link}>{label}</NavLink>)}
            <div className="flex gap-2">{account}</div>
          </nav>
        )}
      </header>

      <main key={pathname} className="s-page">{children}</main>

      <footer className="bg-[#001b3a] text-sm text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
          <div>
            <img src="/campus95-logo.png" alt="Campus 95" className="h-16 w-auto rounded-xl bg-white px-3 py-1" />
            <p className="mt-4 max-w-xs">Empowering students through quality education and expert online tutoring. Learn anytime, grow anywhere.</p>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-bold text-white">Quick links</h3>
            {LINKS.slice(1).map(([label, to]) => <Link key={to} to={to} className="hover:text-orange-300">{label}</Link>)}
            <Link to="/trial" className="hover:text-orange-300">Free trial</Link>
            <Link to="/login" className="hover:text-orange-300">Student / staff login</Link>
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-white">Contact</h3>
            <p>24/7 Online</p><p>{CONTACT.address}</p><p>{CONTACT.phone}</p><p>{CONTACT.email}</p>
          </div>
        </div>
        <p className="border-t border-white/10 py-4 text-center text-xs">Campus 95 · {new Date().getFullYear()} · All rights reserved.</p>
      </footer>

      <a href={whatsappLink("Assalam o Alaikum, I would like to know about your courses.")} target="_blank" rel="noopener noreferrer"
        className="s-ping fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-[#128c4a] px-4 py-3 text-sm font-bold text-white shadow-lg">
        <MessageCircle size={20} /><span className="hidden sm:inline">Chat with us</span>
      </a>
    </div>
  );
}

export function PageHead({ title, note }: { title: string; note: string }) {
  return (
    <div className="bg-[#f4f6fb]">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <h1 className="text-4xl font-black text-[#002855]">{title}</h1>
        <p className="mt-2 max-w-xl text-slate-600">{note}</p>
      </div>
    </div>
  );
}
