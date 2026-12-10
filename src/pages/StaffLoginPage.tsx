/**
 * StaffLoginPage — W1 real Firebase Auth login.
 * - signInWithEmailAndPassword only. No Google. No demo hints.
 * - 5 failed attempts lock the form for 15 minutes.
 * - Staff ID format: staffid@triageiq.internal (email is derived from Staff ID input).
 */
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { User, Lock, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getDefaultRouteForRole } from '../config/roles';

export const StaffLoginPage: React.FC = () => {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { login, logout, recordFailedAttempt, lockoutUntil, failedAttempts, isAuthenticated, user } = useAuth();

  const [staffId,       setStaffId]       = useState('');
  const [password,      setPassword]      = useState('');
  const [showPassword,  setShowPassword]  = useState(false);
  const [error,         setError]         = useState('');
  const [loading,       setLoading]       = useState(false);
  const [lockRemaining, setLockRemaining] = useState(0);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      const from = (location.state as { from?: { pathname: string } })?.from?.pathname;
      navigate(from ?? getDefaultRouteForRole(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate, location.state]);

  // Lockout countdown
  useEffect(() => {
    if (!lockoutUntil) { setLockRemaining(0); return; }
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
      setLockRemaining(remaining);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lockoutUntil]);

  // Page title
  useEffect(() => { document.title = 'Staff Login — Government Hospital TriageIQ'; }, []);

  const isLocked = !!lockoutUntil && Date.now() < lockoutUntil;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (isLocked || loading) return;
    setError('');

    if (!staffId.trim())   { setError('Enter your Staff ID.'); return; }
    if (!password.trim())  { setError('Enter your password.'); return; }

    // Map Staff ID to Firebase email: trim, lowercase, append domain
    const email = staffId.trim().toLowerCase().includes('@')
      ? staffId.trim().toLowerCase()
      : `${staffId.trim().toLowerCase()}@triageiq.internal`;

    setLoading(true);
    try {
      await login(email, password);
      // Navigation handled by useEffect above when user populates
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      // Firebase error codes → user-friendly messages
      let friendly = 'Incorrect Staff ID or password.';
      if (msg.includes('locked')) friendly = msg;
      else if (msg.includes('too-many-requests')) friendly = 'Too many attempts. Try again later.';
      setError(friendly);
      if (!msg.includes('locked')) recordFailedAttempt();
    } finally {
      setLoading(false);
    }
  }

  const inputBase = [
    'w-full min-h-[52px] rounded-full pl-12 pr-5 text-sm text-white',
    'bg-[#1a4d35] border border-[#2d6b4a]',
    'placeholder:text-[#7ab894]',
    'focus:outline-none focus:ring-2 focus:ring-[#4ade80]',
    'transition-colors disabled:opacity-50',
  ].join(' ');

  const iconBase = 'absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#7ab894] pointer-events-none';

  const lockMins  = Math.floor(lockRemaining / 60);
  const lockSecs  = lockRemaining % 60;

  return (
    <div className="min-h-screen flex" style={{ fontFamily: "'Inter', sans-serif" }}>

      {/* Left decorative panel */}
      <div
        className="hidden lg:flex flex-1 relative overflow-hidden items-center justify-center"
        style={{ background: 'linear-gradient(135deg, #ffffff 0%, #e8f7ef 60%, #c8ead8 100%)' }}
        aria-hidden="true"
      >
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 600 700" preserveAspectRatio="xMidYMid slice">
          <ellipse cx="80"  cy="80"  rx="140" ry="130" fill="#c8ead8" opacity="0.55" />
          <ellipse cx="60"  cy="560" rx="110" ry="100" fill="#b2dcc8" opacity="0.45" />
          <circle  cx="430" cy="90"  r="38"             fill="#aad4be" opacity="0.50" />
          <path d="M600,0 C520,120 580,250 520,380 C460,510 540,620 480,700 L600,700 Z" fill="#1a4d35" opacity="0.90" />
        </svg>
        <div className="relative z-10 p-16 text-center">
          <h2 className="text-3xl font-black text-[#1a4d35] mb-3">Government Hospital</h2>
          <p className="text-[#2d6b4a] font-medium">TriageIQ Staff Portal</p>
          <p className="text-sm text-[#5a9a72] mt-4 max-w-xs">
            Authorised clinical staff only. Use your Staff ID and issued password.
          </p>
        </div>
      </div>

      {/* Right login panel */}
      <div
        className="w-full lg:w-[480px] xl:w-[520px] flex flex-col relative overflow-hidden"
        style={{ background: 'linear-gradient(160deg, #0f3024 0%, #1a4d35 60%, #0f3024 100%)' }}
      >
        <svg className="absolute top-0 left-0 w-48 h-48 opacity-20" viewBox="0 0 200 200" aria-hidden="true">
          <ellipse cx="0" cy="0" rx="160" ry="150" fill="#2d6b4a" />
        </svg>

        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-10 pb-16">
          <h1 className="text-5xl font-black text-white mb-10 tracking-widest" style={{ letterSpacing: '0.15em' }}>
            LOGIN
          </h1>

          {/* Lockout banner */}
          {isLocked && (
            <div role="alert" className="w-full max-w-sm mb-5 rounded-xl bg-red-900/40 border border-red-500/40 px-4 py-3 text-sm text-red-200 text-center">
              Too many failed attempts. Locked for{' '}
              <strong>{lockMins}:{lockSecs.toString().padStart(2, '0')}</strong>.
            </div>
          )}

          <form onSubmit={handleLogin} noValidate className="w-full max-w-sm space-y-5">
            {/* Staff ID */}
            <div className="space-y-1.5">
              <label htmlFor="staffId" className="block text-sm font-semibold text-white/80">
                Staff ID
              </label>
              <div className="relative">
                <User className={iconBase} aria-hidden="true" />
                <input
                  id="staffId"
                  type="text"
                  autoComplete="username"
                  value={staffId}
                  onChange={e => setStaffId(e.target.value)}
                  placeholder="Your Staff ID"
                  disabled={isLocked || loading}
                  className={inputBase}
                  aria-required="true"
                  aria-describedby={error ? 'login-error' : undefined}
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-sm font-semibold text-white/80">
                Password
              </label>
              <div className="relative">
                <Lock className={iconBase} aria-hidden="true" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Password"
                  disabled={isLocked || loading}
                  className={[inputBase, 'pr-12'].join(' ')}
                  aria-required="true"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  disabled={isLocked}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#7ab894] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4ade80] rounded-full p-0.5"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Attempts remaining */}
            {failedAttempts > 0 && !isLocked && (
              <p className="text-xs text-amber-300 text-center" aria-live="polite">
                {MAX_ATTEMPTS - failedAttempts} attempt{MAX_ATTEMPTS - failedAttempts !== 1 ? 's' : ''} remaining before lockout.
              </p>
            )}

            {/* Error */}
            {error && (
              <p id="login-error" className="text-sm text-red-300 font-medium text-center" role="alert">
                {error}
              </p>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={isLocked || loading}
              className={[
                'w-full min-h-[52px] rounded-full',
                'bg-[#1a4d35] border border-[#2d6b4a]',
                'text-white text-base font-black tracking-widest uppercase',
                'hover:bg-[#245c41] transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4ade80]',
                'flex items-center justify-center gap-2',
                'disabled:opacity-50 disabled:cursor-not-allowed',
              ].join(' ')}
            >
              {loading ? 'Signing in…' : 'LOGIN'}
            </button>
          </form>

          <a href="/" className="mt-8 text-xs text-[#7ab894] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4ade80] rounded">
            ← Back to public home
          </a>
        </div>

        <div className="relative z-10 px-10 pb-6 text-center">
          <p className="text-[11px] text-[#5a9a72]">
            Decision support only. A clinician decides.
          </p>
        </div>
      </div>
    </div>
  );
};

// W1.7 — build check constant (checked by scripts/check-build.mjs)
export const MAX_ATTEMPTS = 5;