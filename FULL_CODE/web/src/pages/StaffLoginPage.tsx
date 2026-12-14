/**
 * Staff ID is mapped to a Supabase internal email; the password is sent only to Supabase Auth.
 * 5 failed attempts → 15-minute client lockout, in addition to Supabase rate limits.
 */
import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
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

  useEffect(() => { document.title = "Staff Sign In — Government Hospital TriageIQ"; }, []);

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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm p-8 space-y-6">

        {/* Header */}
        <div className="text-center space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Government Hospital TriageIQ
          </p>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Staff sign in</h1>
        </div>

        {/* Signed-out message */}
        {signedOutMessage && (
          <div role="status" className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 text-center">
            {signedOutMessage}
          </div>
        )}

        {/* Lockout */}
        {isLocked && (
          <div role="alert" className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2 text-center">
            Too many failed attempts. Try again in{" "}
            <strong>{lockMins}:{lockSecs.toString().padStart(2, "0")}</strong>.
          </div>
        )}

        <form onSubmit={handleLogin} noValidate className="space-y-4">

          {/* Staff ID */}
          <div className="space-y-1">
            <label htmlFor="staffId" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Staff ID
            </label>
            <input
              id="staffId"
              type="text"
              autoComplete="username"
              value={staffId}
              onChange={e => setStaffId(e.target.value)}
              disabled={isLocked}
              placeholder="Your Staff ID"
              aria-required="true"
              aria-describedby={error ? "login-error" : undefined}
              className="w-full min-h-[44px] border border-slate-300 dark:border-slate-600 rounded-lg px-3 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1a4d35] dark:focus:ring-green-500 disabled:opacity-50"
            />
          </div>

          {/* Password */}
          <div className="space-y-1">
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                disabled={isLocked}
                placeholder="Password"
                aria-required="true"
                className="w-full min-h-[44px] border border-slate-300 dark:border-slate-600 rounded-lg px-3 pr-10 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#1a4d35] dark:focus:ring-green-500 disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35] rounded"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Attempts warning */}
          {failedAttempts > 0 && !isLocked && (
            <p className="text-xs text-amber-600 dark:text-amber-400" aria-live="polite">
              {MAX_ATTEMPTS - failedAttempts} attempt{MAX_ATTEMPTS - failedAttempts !== 1 ? "s" : ""} remaining before lockout.
            </p>
          )}

          {/* Error */}
          {error && (
            <p id="login-error" role="alert" className="text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isLocked}
            className="w-full min-h-[44px] bg-[#1a4d35] hover:bg-[#245c41] dark:bg-green-700 dark:hover:bg-green-600 text-white font-semibold rounded-lg text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35] focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Sign in
          </button>
        </form>

        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          Decision support only — a clinician decides.
        </p>

        <div className="text-center">
          <a href="/" className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 underline-offset-2 hover:underline">
            ← Back to home
          </a>
        </div>
      </div>
    </div>
  );
};
