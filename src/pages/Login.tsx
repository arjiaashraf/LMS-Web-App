import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff, ArrowLeft, KeyRound } from "lucide-react";
import { apiFetch } from "../services/api";
import AuthFrame from "../components/AuthFrame";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Forgot / Reset Password states
  const [resetMode, setResetMode] = useState(false);
  const [resetStep, setResetStep] = useState<"request" | "confirm">("request");
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await apiFetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.verification_required) {
          navigate(
            `/verify-email?email=${encodeURIComponent(
              data.email || email.trim().toLowerCase()
            )}`
          );
          return;
        }

        throw new Error(data.message || "Invalid email or password.");
      }

      if (
        !["admin", "student", "instructor"].includes(data.role) ||
        !data.token
      ) {
        throw new Error("Invalid authentication response.");
      }

      localStorage.setItem(
        "user",
        JSON.stringify({
          id: data.id,
          name: data.name,
          email: data.email,
          role: data.role,
          token: data.token,
        })
      );

      const destinations: Record<string, string> = {
        admin: "/admin-dashboard",
        student: "/student-dashboard",
        instructor: "/instructor-dashboard",
      };

      navigate(destinations[data.role], { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  };

  const openResetMode = () => {
    setResetMode(true);
    setResetStep("request");
    setResetEmail(email.trim().toLowerCase());
    setResetCode("");
    setNewPassword("");
    setConfirmPassword("");
    setResetError("");
    setResetMessage("");
  };

  const backToLogin = () => {
    setResetMode(false);
    setResetError("");
    setResetMessage("");
  };

  const handleRequestCode = async (e: FormEvent) => {
    e.preventDefault();
    setResetError("");
    setResetMessage("");
    setResetLoading(true);

    const normalizedEmail = resetEmail.trim().toLowerCase();

    try {
      const response = await apiFetch("/api/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: normalizedEmail,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to send reset code.");
      }

      setResetEmail(normalizedEmail);
      setResetStep("confirm");
      setResetMessage(
        data.message ||
          "If this email is registered, a reset code has been sent."
      );
    } catch (err) {
      setResetError(
        err instanceof Error ? err.message : "Unable to send reset code."
      );
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmReset = async (e: FormEvent) => {
    e.preventDefault();
    setResetError("");
    setResetMessage("");

    if (newPassword.length < 8) {
      setResetError("New password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match.");
      return;
    }

    setResetLoading(true);

    try {
      const response = await apiFetch("/api/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: resetEmail.trim().toLowerCase(),
          code: resetCode.trim(),
          newPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to reset password.");
      }

      setEmail(resetEmail.trim().toLowerCase());
      setPassword("");
      setResetMode(false);
      setError("");
      alert(
        data.message ||
          "Password reset successfully. Please sign in with your new password."
      );
    } catch (err) {
      setResetError(
        err instanceof Error ? err.message : "Unable to reset password."
      );
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <AuthFrame
      badge={resetMode ? "Account Recovery" : "Student & Staff Portal"}
      headline={
        resetMode
          ? "Reset your password in two quick steps."
          : "Welcome back to Campus 95."
      }
      subtitle={
        resetMode
          ? "Request a verification code by email and set a new password."
          : "Courses, fee invoices, payment proofs, and live classes all in one place."
      }
    >
      {!resetMode ? (
        <>
          <h1 className="text-2xl font-extrabold text-[#002855]">
            Welcome Back
          </h1>

          <p className="mt-1.5 text-sm text-slate-500">
            Sign in to your Campus 95 account
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="login-email"
                className="mb-2 block text-sm font-semibold text-[#002855]"
              >
                Email Address
              </label>

              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="c95-input"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-sm font-semibold text-[#002855]"
                >
                  Password
                </label>

                <button
                  type="button"
                  onClick={openResetMode}
                  className="text-xs font-semibold text-[#f97316] hover:underline"
                >
                  Forgot Password?
                </button>
              </div>

              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="c95-input !pr-11"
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

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#002855] py-3 font-semibold text-white shadow-lg shadow-[#002855]/25 transition hover:bg-[#003875] disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 text-center">
            <p className="text-sm text-slate-600">
              Don&apos;t have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-[#f97316] hover:underline"
              >
                Sign Up
              </Link>
            </p>

            <Link
              to="/verify-email"
              className="mt-3 inline-block text-sm text-slate-500 hover:text-[#002855]"
            >
              Verify your email
            </Link>
          </div>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={backToLogin}
            className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#002855]"
          >
            <ArrowLeft size={16} />
            Back to Sign In
          </button>

          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-[#f97316]/15 p-2 text-[#f97316]">
              <KeyRound size={20} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#002855]">
                Reset Password
              </h1>
              <p className="text-xs text-slate-500">
                {resetStep === "request"
                  ? "Enter your registered email to receive a reset code"
                  : "Enter the reset code and choose a new password"}
              </p>
            </div>
          </div>

          {resetError && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
            >
              {resetError}
            </div>
          )}

          {resetMessage && (
            <div
              role="status"
              className="mt-5 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
            >
              {resetMessage}
            </div>
          )}

          {resetStep === "request" ? (
            <form onSubmit={handleRequestCode} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="reset-email"
                  className="mb-2 block text-sm font-semibold text-[#002855]"
                >
                  Registered Email Address
                </label>

                <input
                  id="reset-email"
                  name="resetEmail"
                  type="email"
                  autoComplete="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="c95-input"
                />
              </div>

              <button
                type="submit"
                disabled={resetLoading}
                className="w-full rounded-xl bg-[#f97316] py-3 font-semibold text-white shadow-lg shadow-[#f97316]/25 transition hover:bg-orange-600 disabled:opacity-50"
              >
                {resetLoading ? "Sending code..." : "Send Reset Code"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleConfirmReset} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="reset-code"
                  className="mb-2 block text-sm font-semibold text-[#002855]"
                >
                  Reset Code
                </label>

                <input
                  id="reset-code"
                  name="resetCode"
                  type="text"
                  inputMode="numeric"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="c95-input"
                />
              </div>

              <div>
                <label
                  htmlFor="new-password"
                  className="mb-2 block text-sm font-semibold text-[#002855]"
                >
                  New Password
                </label>

                <div className="relative">
                  <input
                    id="new-password"
                    name="newPassword"
                    type={showNewPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="c95-input !pr-11"
                  />

                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={
                      showNewPassword ? "Hide new password" : "Show new password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#002855] focus:outline-none"
                  >
                    {showNewPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-new-password"
                  className="mb-2 block text-sm font-semibold text-[#002855]"
                >
                  Confirm New Password
                </label>

                <input
                  id="confirm-new-password"
                  name="confirmPassword"
                  type={showNewPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="c95-input"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setResetStep("request")}
                  className="text-xs font-medium text-slate-500 hover:text-[#002855]"
                >
                  Change email / resend code
                </button>
              </div>

              <button
                type="submit"
                disabled={resetLoading}
                className="w-full rounded-xl bg-[#002855] py-3 font-semibold text-white shadow-lg shadow-[#002855]/25 transition hover:bg-[#003875] disabled:opacity-50"
              >
                {resetLoading ? "Resetting password..." : "Reset Password"}
              </button>
            </form>
          )}
        </>
      )}
    </AuthFrame>
  );
}

export default Login;