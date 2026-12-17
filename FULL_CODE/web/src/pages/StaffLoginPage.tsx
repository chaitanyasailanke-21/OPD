/**
 * Staff ID is mapped to a Supabase internal email; the password is sent only to Supabase Auth.
 * 5 failed attempts → 15-minute client lockout, in addition to Supabase rate limits.
 */
import React, { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Eye, EyeOff, Hospital } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getDefaultRouteForRole } from "../config/roles";

const MAX_ATTEMPTS = 5;

export const StaffLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, recordFailedAttempt, lockoutUntil, failedAttempts, isAuthenticated, user, signedOutMessage } = useAuth();

  const [staffId,       setStaffId]       = useState("");
  const [password,      setPassword]      = useState("");
  const [showPassword,  setShowPassword]  = useState(false);
  const [error,         setError]         = useState("");
  const [lockRemaining, setLockRemaining] = useState(0);

  useEffect(() => { document.title = "Staff Login — Chandrapuri Government Hospital"; }, []);

  useEffect(() => {
    if (isAuthenticated && user) {
      const from = (location.state as { from?: { pathname: string } })?.from?.pathname;
      navigate(from ?? getDefaultRouteForRole(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate, location.state]);

  useEffect(() => {
    if (!lockoutUntil) { setLockRemaining(0); return; }
    const tick = () => setLockRemaining(Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lockoutUntil]);

  const isLocked = !!lockoutUntil && Date.now() < lockoutUntil;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (isLocked) return;
    setError("");
    if (!staffId.trim())  { setError("Enter your Staff ID."); return; }
    if (!password.trim()) { setError("Enter your password."); return; }
    try {
      await login(staffId, password);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "WRONG_CREDENTIALS") {
        setError("Wrong ID or password");
        recordFailedAttempt();
      } else if (msg === "LOCKED") {
        setError(msg);
      } else {
        setError("Wrong ID or password");
        recordFailedAttempt();
      }
    }
  }

  const lockMins = Math.floor(lockRemaining / 60);
  const lockSecs = lockRemaining % 60;

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F4F5F6] text-[#111827] dark:bg-[#111312] dark:text-[#F3F4F6] md:grid-cols-12" style={{ fontFamily: 'Lato, sans-serif' }}>
      <main className="flex flex-col justify-between gap-8 border-b border-[#D1D5DB] bg-white p-8 dark:border-[#2E3330] dark:bg-[#181B19] md:col-span-5 md:border-b-0 md:border-r lg:p-12">
        <div className="my-auto mx-auto flex w-full max-w-sm flex-col gap-5">
          <div className="flex items-center gap-3 border-b border-[#D1D5DB] pb-3 dark:border-[#2E3330]">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#14532D] text-white">
              <Hospital className="h-[22px] w-[22px]" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-semibold leading-7 text-[#111827] dark:text-[#F3F4F6]">Staff Sign In</h1>
              <p className="text-xs leading-4 text-[#4B5563] dark:text-[#9CA3AF]">Chandrapuri Government Hospital</p>
            </div>
          </div>

          {signedOutMessage && (
            <div role="status" className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
              {signedOutMessage}
            </div>
          )}

          {isLocked && (
            <div role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
              Too many failed attempts. Try again in <strong>{lockMins}:{lockSecs.toString().padStart(2, "0")}</strong>.
            </div>
          )}

          <form onSubmit={handleLogin} noValidate className="flex flex-col gap-4">
            <label htmlFor="staffId" className="flex flex-col gap-1.5 text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
              <span>Staff ID</span>
              <input
                id="staffId"
                type="text"
                autoComplete="username"
                value={staffId}
                onChange={e => setStaffId(e.target.value)}
                disabled={isLocked}
                placeholder="e.g. NURSE-104"
                aria-required="true"
                aria-describedby={error ? "login-error" : undefined}
                className="min-h-11 w-full rounded border border-[#D1D5DB] bg-white px-3 py-2 font-mono text-sm text-[#111827] placeholder:text-[#6B7280] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] disabled:opacity-50 dark:border-[#2E3330] dark:bg-[#181B19] dark:text-[#F3F4F6] dark:placeholder:text-[#9CA3AF] dark:focus-visible:ring-[#4ADE80]"
              />
            </label>

            <label htmlFor="password" className="flex flex-col gap-1.5 text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
              <span>Password</span>
              <span className="relative flex items-center">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  disabled={isLocked}
                  aria-required="true"
                  aria-describedby={error ? "login-error" : undefined}
                  className="min-h-11 w-full rounded border border-[#D1D5DB] bg-white py-2 pl-3 pr-12 text-sm text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] disabled:opacity-50 dark:border-[#2E3330] dark:bg-[#181B19] dark:text-[#F3F4F6] dark:focus-visible:ring-[#4ADE80]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 inline-flex h-10 w-10 items-center justify-center rounded text-[#4B5563] hover:bg-[#F8F9FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] dark:text-[#9CA3AF] dark:hover:bg-[#242826] dark:focus-visible:ring-[#4ADE80]"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                </button>
              </span>
            </label>

            {failedAttempts > 0 && !isLocked && (
              <p className="text-xs text-amber-700 dark:text-amber-300" aria-live="polite">
                {MAX_ATTEMPTS - failedAttempts} attempt{MAX_ATTEMPTS - failedAttempts !== 1 ? "s" : ""} remaining before lockout.
              </p>
            )}

            {error && <p id="login-error" role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}

            <button
              type="submit"
              disabled={isLocked}
              className="min-h-11 w-full rounded bg-[#14532D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1A4D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#4ADE80] dark:text-[#052E16] dark:hover:bg-[#22C55E] dark:focus-visible:ring-[#4ADE80]"
            >
              Sign in
            </button>
          </form>

          <div className="flex items-center justify-center border-t border-[#D1D5DB] pt-3 dark:border-[#2E3330]">
            <Link to="/" className="inline-flex min-h-11 items-center px-3 text-xs font-medium text-[#14532D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] dark:text-[#4ADE80] dark:focus-visible:ring-[#4ADE80]">
              Return to Home
            </Link>
          </div>
        </div>
        <footer className="text-center" />
      </main>

      <div className="relative min-h-[420px] overflow-hidden bg-[#E5F3EF] dark:bg-[#1E3028] md:col-span-7 md:min-h-screen">
        <img
          src="/staff-login-heart.png"
          alt="Green anatomical heart etching illustration for Chandrapuri Government Hospital TriageIQ"
          className="h-full min-h-[420px] w-full object-cover object-right md:absolute md:inset-0 md:min-h-0"
        />
      </div>
    </div>
  );
};
