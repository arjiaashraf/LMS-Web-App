import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff, CheckCircle2, ShieldCheck } from "lucide-react";
import { apiFetch } from "../services/api";

function AuthFrame({
  badge,
  headline,
  subtitle,
  children,
}: {
  badge: string;
  headline: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#001733] flex items-center justify-center px-4 py-10 text-slate-900">
      <style>{`
        @keyframes c95OrbA {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(30px, -24px, 0) scale(1.08); }
        }
        @keyframes c95OrbB {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(-34px, 24px, 0) scale(1.07); }
        }
        @keyframes c95CardEnter {
          from { opacity: 0; transform: translateY(14px) scale(0.99); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .c95-orb-a { animation: c95OrbA 11s ease-in-out infinite; }
        .c95-orb-b { animation: c95OrbB 9.5s ease-in-out infinite; }
        .c95-card-enter { animation: c95CardEnter 0.45s cubic-bezier(0.22, 1, 0.36, 1) both; }
        @media (prefers-reduced-motion: reduce) {
          .c95-orb-a, .c95-orb-b, .c95-card-enter { animation: none; }
        }
      `}</style>

      <div className="pointer-events-none absolute inset-0">
        <div
          className="c95-orb-a absolute -top-28 -left-24 h-96 w-96 rounded-full opacity-45 blur-3xl"
          style={{
            background: "radial-gradient(circle, #1d4ed8 0%, #002855 70%)",
          }}
        />
        <div
          className="c95-orb-b absolute -bottom-28 -right-24 h-[28rem] w-[28rem] rounded-full opacity-35 blur-3xl"
          style={{
            background: "radial-gradient(circle, #f97316 0%, #c2410c 70%)",
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.09]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
      </div>

      <div className="c95-card-enter relative z-10 grid w-full max-w-5xl overflow-hidden rounded-2xl border border-white/15 bg-white shadow-[0_28px_90px_rgba(0,0,0,0.45)] lg:grid-cols-12">
        <div className="relative flex flex-col justify-between bg-[#002855] p-8 text-white lg:col-span-5 sm:p-10">
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              background:
                "radial-gradient(circle at 85% 15%, #f97316 0%, transparent 45%)",
            }}
          />

          <div className="relative z-10 space-y-6">
            <div className="inline-flex items-center gap-3 rounded-xl bg-white px-3.5 py-2 shadow-sm">
              <img
                src="/campus95-logo.png"
                alt="Campus 95 - Success Ahead"
                className="h-10 w-auto object-contain"
              />
              <div className="leading-tight">
                <div className="text-sm font-black text-[#002855]">CAMPUS 95</div>
                <div className="text-[10px] font-bold text-[#f97316]">
                  Success Ahead
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <span className="inline-block rounded-full border border-[#f97316]/50 bg-[#f97316]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-orange-200">
                {badge}
              </span>
              <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
                {headline}
              </h2>
              <p className="text-sm leading-relaxed text-slate-200/85">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-10 space-y-2.5 border-t border-white/15 pt-5 text-xs text-slate-200">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={15} className="text-[#f97316]" />
              <span>Instant fee invoices & payment proof tracking</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck size={15} className="text-[#f97316]" />
              <span>Role-based portal access & OTP verification</span>
            </div>
          </div>
        </div>

        <div className="p-7 sm:p-10 lg:col-span-7">{children}</div>
      </div>
    </div>
  );
}

function Register() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState("student");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      const response = await apiFetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          email: normalizedEmail,
          password,
          role,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Registration failed.");
      }

      navigate(
        `/verify-email?email=${encodeURIComponent(normalizedEmail)}`,
        { replace: true }
      );
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Registration failed."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame
      badge="New Account"
      headline="Join Campus 95 LMS."
      subtitle="Create a student or instructor account and access the portal after email verification."
    >
      <h1 className="text-2xl font-extrabold text-[#002855]">
        Create Account
      </h1>

      <p className="mt-1.5 text-sm text-slate-500">
        Join Campus 95 Learning Management System
      </p>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <form onSubmit={handleRegister} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="register-name"
            className="mb-1.5 block text-sm font-semibold text-[#002855]"
          >
            Full Name
          </label>
          <input
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            minLength={2}
            maxLength={100}
            className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-4 py-3 outline-none transition focus:border-[#002855] focus:bg-white focus:ring-2 focus:ring-[#f97316]/25"
            placeholder="Enter your full name"
          />
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="mb-1.5 block text-sm font-semibold text-[#002855]"
          >
            Email Address
          </label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-4 py-3 outline-none transition focus:border-[#002855] focus:bg-white focus:ring-2 focus:ring-[#f97316]/25"
            placeholder="Enter your real email"
          />
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="mb-1.5 block text-sm font-semibold text-[#002855]"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-3 pl-4 pr-11 outline-none transition focus:border-[#002855] focus:bg-white focus:ring-2 focus:ring-[#f97316]/25"
              placeholder="At least 8 characters"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#002855] focus:outline-none"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="register-role"
            className="mb-1.5 block text-sm font-semibold text-[#002855]"
          >
            Register As
          </label>
          <select
            id="register-role"
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-4 py-3 outline-none transition focus:border-[#002855] focus:bg-white focus:ring-2 focus:ring-[#f97316]/25"
          >
            <option value="student">Student</option>
            <option value="instructor">Instructor</option>
          </select>
        </div>

        <button
          disabled={loading}
          type="submit"
          className="w-full rounded-xl bg-[#f97316] py-3 font-semibold text-white shadow-lg shadow-[#f97316]/25 transition hover:bg-orange-600 disabled:opacity-60"
        >
          {loading ? "Creating account..." : "Create Account"}
        </button>
      </form>

      <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
        Already registered?{" "}
        <Link
          to="/login"
          className="font-semibold text-[#002855] hover:underline"
        >
          Sign In
        </Link>
      </p>
    </AuthFrame>
  );
}

export default Register;