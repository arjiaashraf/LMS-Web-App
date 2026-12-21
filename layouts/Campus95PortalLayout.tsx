import { useState } from "react";
import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, LogOut } from "lucide-react";

type NavItem = {
  label: string;
  to: string;
};

type Props = {
  title: string;
  navItems?: NavItem[];
  showChrome?: boolean;
  children: ReactNode;
};

const DEFAULT_NAV: NavItem[] = [
  { label: "Dashboard", to: "/student-dashboard" },
  { label: "Invoices", to: "/student-payments" },
  { label: "Verify Email", to: "/verify-email" },
];

export default function Campus95PortalLayout({
  title,
  navItems = DEFAULT_NAV,
  showChrome = true,
  children,
}: Props) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  return (
    <div className="c95-page-bg min-h-screen flex flex-col">
      {showChrome && (
        <>
          {/* Top Navbar */}
          <header className="sticky top-0 z-40 bg-[#002855] text-white border-b-2 border-[#f97316] shadow-md">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
              <Link to="/" className="flex items-center gap-2.5">
                <span className="inline-flex h-9 items-center rounded-lg bg-white px-2.5 shadow-sm">
                  <img
                    src="/campus95-logo.png"
                    alt="Campus 95"
                    className="h-6 w-auto object-contain"
                  />
                </span>
                <span className="hidden sm:inline text-sm font-extrabold tracking-wide">
                  CAMPUS 95
                </span>
              </Link>

              <nav className="hidden md:flex items-center gap-1">
                {navItems.map((item) => {
                  const active = pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                        active
                          ? "bg-[#f97316] text-white"
                          : "text-slate-100 hover:bg-white/10"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10"
                >
                  <LogOut size={14} /> Logout
                </button>
              </nav>

              <button
                type="button"
                onClick={() => setMobileOpen((o) => !o)}
                className="md:hidden rounded-lg p-2 hover:bg-white/10"
                aria-label="Toggle menu"
              >
                {mobileOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>

            {mobileOpen && (
              <div className="md:hidden border-t border-white/15 bg-[#001d3d] px-4 py-3 space-y-1">
                {navItems.map((item) => {
                  const active = pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={`block rounded-lg px-3 py-2 text-sm font-semibold ${
                        active ? "bg-[#f97316] text-white" : "text-slate-100"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-orange-200 hover:bg-white/10"
                >
                  <LogOut size={15} /> Logout
                </button>
              </div>
            )}
          </header>

          {/* Sub-header Banner */}
          <section className="c95-hero-shell border-b border-white/10">
            <div className="pointer-events-none absolute inset-0">
              <div className="c95-orb-a absolute -top-24 -left-20 h-64 w-64 rounded-full opacity-35 blur-3xl" />
              <div className="c95-orb-b absolute -bottom-24 -right-20 h-72 w-72 rounded-full opacity-30 blur-3xl" />
              <div className="c95-grid-overlay absolute inset-0" />
            </div>
            <div className="relative z-10 mx-auto max-w-7xl px-4 py-5 sm:px-6">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {title}
              </h1>
            </div>
          </section>
        </>
      )}

      {/* Main Content */}
      <main
        className={
          showChrome
            ? "c95-anim-in mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6"
            : "c95-anim-in flex-1 w-full"
        }
      >
        {children}
      </main>

      {showChrome && (
        <footer className="bg-[#002855] text-slate-200 border-t-2 border-[#f97316]">
          <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-2 px-4 py-4 text-xs sm:px-6">
            <span>Campus 95 — Success Ahead</span>
            <span className="text-slate-300">
              Student Portal • Invoices • Support
            </span>
          </div>
        </footer>
      )}
    </div>
  );
}