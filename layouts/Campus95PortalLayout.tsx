import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { apiFetch } from "../src/services/api";
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, ClipboardList, CalendarCheck,
  FileText, Video, BarChart3, Headphones, DollarSign, MessageSquare, Wallet,
  UserRound, Award, Menu, X, LogOut, UserPlus, CalendarDays, FolderOpen, BadgeCheck, TrendingUp, ShieldCheck, Globe,
  type LucideIcon,
} from "lucide-react";

type Item = [label: string, to: string, icon: LucideIcon];

const NAV: Record<string, Item[]> = {
  admin: [
    ["Dashboard", "/admin-dashboard", LayoutDashboard],
    ["Students", "/students", Users],
    ["Trial Students", "/trial-students", UserPlus],
    ["Teachers", "/teachers", GraduationCap],
    ["Courses", "/courses", BookOpen],
    ["Payments", "/admin-payments", DollarSign],
    ["Expenses", "/expenses", Wallet],
    ["Class Schedule", "/class-schedule", CalendarDays],
    ["Assignments", "/assignments", ClipboardList],
    ["Attendance", "/attendance", CalendarCheck],
    ["Tests & Results", "/exams", FileText],
    ["Online Classes", "/announcements", Video],
    ["Timetable", "/timetable", CalendarDays],
    ["Study Material", "/study-material", FolderOpen],
    ["Certificates", "/certificates", BadgeCheck],
    ["WhatsApp Logs", "/admin/whatsapp", MessageSquare],
    ["Complaints", "/admin/complaints", Headphones],
    ["Reports", "/reports", BarChart3],
    ["Staff & Activity", "/staff", ShieldCheck],
  ],
  instructor: [
    ["Dashboard", "/instructor-dashboard", LayoutDashboard],
    ["My Courses", "/instructor-dashboard?tab=courses", BookOpen],
    ["Assignments", "/instructor-dashboard?tab=assignments", ClipboardList],
    ["Online Classes", "/instructor-dashboard?tab=classes", Video],
    ["Class Schedule", "/class-schedule", CalendarDays],
    ["Timetable", "/timetable", CalendarDays],
    ["Study Material", "/study-material", FolderOpen],
    ["Attendance", "/instructor-dashboard?tab=attendance", CalendarCheck],
    ["Tests & Results", "/instructor-dashboard?tab=exams", FileText],
    ["Salary Slips", "/instructor-dashboard?tab=salary", Wallet],
    ["Submit Complaint", "/instructor-dashboard?tab=complaints", Headphones],
    ["My Profile", "/instructor-dashboard?tab=profile", UserRound],
  ],
  student: [
    ["Dashboard", "/student-dashboard", LayoutDashboard],
    ["My Courses", "/student-courses", BookOpen],
    ["Assignments", "/student-assignments", ClipboardList],
    ["Online Classes", "/student-classes", Video],
    ["Class Schedule", "/class-schedule", CalendarDays],
    ["Study Material", "/study-material", FolderOpen],
    ["My Progress", "/my-progress", TrendingUp],
    ["Certificates", "/certificates", BadgeCheck],
    ["Attendance", "/student-attendance", CalendarCheck],
    ["Payments", "/student-payments", DollarSign],
    ["Results", "/student-results", Award],
    ["Tests & Assessments", "/student-announcements", FileText],
    ["Submit Complaint", "/submit-complaint", Headphones],
    ["Profile", "/student-profile", UserRound],
  ],
};

// Purane instructor pages bhi sahi menu item highlight karein
const ALIASES: Record<string, string> = {
  "/teacher-attendance": "/instructor-dashboard?tab=attendance",
  "/instructor/exams": "/instructor-dashboard?tab=exams",
};

function currentUser(): { name?: string; role?: string } {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
}

type Props = {
  title: string;
  navItems?: { label: string; to: string }[];
  showChrome?: boolean;
  children: ReactNode;
};

export default function Campus95PortalLayout({ showChrome = true, children }: Props) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const user = currentUser();
  const [staffRole, setStaffRole] = useState("");
  const accountant = user.role === "admin" && staffRole === "accountant";
  const items = accountant
    ? NAV.admin.filter(([, to]) => to === "/admin-payments")
    : NAV[user.role || ""];

  useEffect(() => {
    if (user.role !== "admin") return;
    apiFetch("/api/x/me")
      .then((r) => r.json())
      .then((data) => setStaffRole(data.staffRole || ""))
      .catch(() => undefined);
  }, [user.role]);

  // Class reminder student ke apne time par bhejne ke liye
  useEffect(() => {
    if (user.role !== "student" || sessionStorage.getItem("c95-tz")) return;
    apiFetch("/api/me/contact", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    })
      .then((r) => r.ok && sessionStorage.setItem("c95-tz", "1"))
      .catch(() => undefined);
  }, [user.role]);

  // Login se pehle ke pages aur exam ke dauran koi menu nahi
  if (!showChrome || !items) {
    return (
      <div className="c95-app min-h-screen">
        <main className="c95-content c95-anim-in mx-auto w-full max-w-7xl px-4 py-7 sm:px-6">
          {children}
        </main>
      </div>
    );
  }

  if (accountant && pathname !== "/admin-payments") return <Navigate to="/admin-payments" replace />;

  const here =
    ALIASES[pathname.startsWith("/instructor/exams") ? "/instructor/exams" : pathname] ??
    pathname + search;

  const handleLogout = () => {
    if (!window.confirm("Are you sure you want to logout?")) return;
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  return (
    <div className="c95-app min-h-screen">
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="fixed left-3 top-3 z-40 rounded-xl bg-[#002855] p-2.5 text-white shadow-lg md:hidden print:hidden"
        >
          <Menu size={20} />
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setOpen(false)} />
      )}

      <aside
        className={`c95-sidebar fixed inset-y-0 left-0 z-50 flex w-64 flex-col text-white transition-transform md:translate-x-0 print:hidden ${
          open ? "translate-x-0" : "invisible -translate-x-full md:visible"
        }`}
      >
        <div className="relative px-4 pb-4 pt-5">
          <div className="flex h-[76px] items-center justify-center rounded-2xl bg-white px-3">
            <img src="/campus95-logo.png" alt="Campus 95 - Success Ahead" className="h-full w-full object-contain" />
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="absolute right-1 top-1 rounded-lg bg-[#002855] p-1 md:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          {items.map(([label, to, Icon]) => {
            const active = here === to;
            return (
              <Link
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`c95-nav-link ${active ? "is-active" : ""}`}
              >
                <Icon size={18} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="mb-2 flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f97316] text-sm font-bold">
              {(user.name || "U").trim().charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name || "User"}</p>
              <p className="text-xs capitalize text-slate-300">{user.role}</p>
            </div>
          </div>
          <Link to="/" className="c95-nav-link w-full">
            <Globe size={18} /> Visit website
          </Link>
          <button type="button" onClick={handleLogout} className="c95-nav-link w-full">
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>

      <main className="c95-content c95-anim-in min-w-0 px-4 pb-8 pt-16 sm:px-6 md:ml-64 md:pt-7 print:ml-0 print:p-0">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
