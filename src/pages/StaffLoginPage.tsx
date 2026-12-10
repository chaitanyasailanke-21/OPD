import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { getDefaultRouteForRole } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';

/* ── Role map: map any typed username to a role for demo ──────────────────── */
const ROLE_BY_KEYWORD: Array<{ keyword: string; role: UserRole }> = [
  { keyword: 'nurse',          role: 'Nurse' },
  { keyword: 'doctor',         role: 'Doctor' },
  { keyword: 'admin',          role: 'Admin' },
  { keyword: 'coord',          role: 'Care coordinator' },
  { keyword: 'emergency',      role: 'Emergency Desk' },
  { keyword: 'bed',            role: 'Bed Manager' },
  { keyword: 'lab',            role: 'Lab Technician' },
  { keyword: 'patient',        role: 'Patient' },
  { keyword: 'caregiver',      role: 'Caregiver' },
  { keyword: 'asha',           role: 'Health worker (ASHA/ANM)' },
  { keyword: 'health',         role: 'Health worker (ASHA/ANM)' },
];

function guessRole(username: string): UserRole {
  const lower = username.toLowerCase();
  for (const { keyword, role } of ROLE_BY_KEYWORD) {
    if (lower.includes(keyword)) return role;
  }
  return 'Nurse'; // default
}

/* ── Decorative blobs (SVG, left panel) ───────────────────────────────────── */
const LeftBlobs: React.FC = () => (
  <svg
    className="absolute inset-0 w-full h-full"
    viewBox="0 0 600 700"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    {/* large mint blob top-left */}
    <ellipse cx="80" cy="80" rx="140" ry="130" fill="#c8ead8" opacity="0.55" />
    {/* medium blob bottom-left */}
    <ellipse cx="60" cy="560" rx="110" ry="100" fill="#b2dcc8" opacity="0.45" />
    {/* small accent circles */}
    <circle cx="430" cy="90"  r="38" fill="#aad4be" opacity="0.50" />
    <circle cx="510" cy="200" r="22" fill="#aad4be" opacity="0.40" />
    <circle cx="20"  cy="300" r="18" fill="#c8ead8" opacity="0.55" />
    <circle cx="400" cy="600" r="26" fill="#aad4be" opacity="0.40" />
    <circle cx="490" cy="490" r="16" fill="#b2dcc8" opacity="0.50" />
    {/* wave divider on right edge */}
    <path
      d="M600,0 C520,120 580,250 520,380 C460,510 540,620 480,700 L600,700 Z"
      fill="#1a4d35"
      opacity="0.90"
    />
  </svg>
);

/* ── Google logo SVG ──────────────────────────────────────────────────────── */
const GoogleLogo: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    <path fill="none" d="M0 0h48v48H0z"/>
  </svg>
);

/* ── Main component ───────────────────────────────────────────────────────── */
export const StaffLoginPage: React.FC = () => {
  const navigate  = useNavigate();
  const { switchRole } = useAuth();

  const [username,     setUsername]     = useState('');
  const [password,     setPassword]     = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error,        setError]        = useState('');
  const [loading,      setLoading]      = useState(false);

  /* Demo login — any username/password works, role inferred from username */
  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!username.trim()) { setError('Please enter a username.'); return; }
    if (!password.trim()) { setError('Please enter a password.'); return; }

    const role = guessRole(username);

    // V1 access control: nurse and admin have env-configured passwords in production
    const nursePass = import.meta.env.VITE_NURSE_PASSWORD as string | undefined;
    const adminPass = import.meta.env.VITE_ADMIN_PASSWORD as string | undefined;
    if (role === 'Nurse' && nursePass && password !== nursePass) {
      setError('Incorrect password.');
      return;
    }
    if (role === 'Admin' && adminPass && password !== adminPass) {
      setError('Incorrect password.');
      return;
    }

    switchRole(role);
    navigate(getDefaultRouteForRole(role));
  }

  /* Google sign-in */
  async function handleGoogle() {
    setLoading(true);
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
      // After Google sign-in, default to Nurse; real mapping happens via Firestore claims
      switchRole('Nurse');
      navigate(getDefaultRouteForRole('Nurse'));
    } catch (err) {
      setError('Google sign-in failed. Try a username and password instead.');
    } finally {
      setLoading(false);
    }
  }

  /* shared input classes */
  const inputBase = [
    'w-full min-h-[52px] rounded-full pl-12 pr-5 text-sm text-white',
    'bg-[#1a4d35] border border-[#2d6b4a]',
    'placeholder:text-[#7ab894]',
    'focus:outline-none focus:ring-2 focus:ring-[#4ade80]',
    'transition-colors',
  ].join(' ');

  const iconBase = 'absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#7ab894] pointer-events-none';

  return (
    <div className="min-h-screen flex" style={{ fontFamily: "'Inter', sans-serif" }}>

      {/* ── LEFT PANEL: white/mint with stethoscope ──────────────────── */}
      <div
        className="hidden lg:flex flex-1 relative overflow-hidden items-center justify-center"
        style={{ background: 'linear-gradient(135deg, #ffffff 0%, #e8f7ef 60%, #c8ead8 100%)' }}
        aria-hidden="true"
      >
        <LeftBlobs />
        {/* Stethoscope illustration — using a large SVG icon as stand-in; swap with real image if available */}
        <div className="relative z-10 flex items-center justify-center w-full h-full p-16">
          <img
            src="/images/stethoscope.png"
            alt=""
            className="w-auto max-h-[480px] drop-shadow-2xl"
            onError={e => {
              /* fallback to SVG icon if no image */
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          {/* SVG stethoscope fallback */}
          <svg
            viewBox="0 0 200 200"
            className="w-72 h-72 opacity-30 absolute"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="100" cy="100" r="90" stroke="#1a4d35" strokeWidth="4" />
            <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" fontSize="80" fill="#1a4d35">🩺</text>
          </svg>
        </div>
      </div>

      {/* ── RIGHT PANEL: dark green ───────────────────────────────────── */}
      <div
        className="w-full lg:w-[480px] xl:w-[520px] flex flex-col relative overflow-hidden"
        style={{ background: 'linear-gradient(160deg, #0f3024 0%, #1a4d35 60%, #0f3024 100%)' }}
      >
        {/* Decorative dark wave top-left */}
        <svg
          className="absolute top-0 left-0 w-48 h-48 opacity-20"
          viewBox="0 0 200 200"
          aria-hidden="true"
        >
          <ellipse cx="0" cy="0" rx="160" ry="150" fill="#2d6b4a" />
        </svg>
        {/* Decorative dark wave bottom-right */}
        <svg
          className="absolute bottom-0 right-0 w-56 h-56 opacity-15"
          viewBox="0 0 200 200"
          aria-hidden="true"
        >
          <ellipse cx="200" cy="200" rx="170" ry="160" fill="#2d6b4a" />
        </svg>

        {/* Google button — top right */}
        <div className="relative z-10 flex justify-end p-6">
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className={[
              'inline-flex items-center gap-2.5 min-h-[44px] px-5 py-2',
              'rounded-full bg-white/10 border border-white/20 backdrop-blur-sm',
              'text-sm font-medium text-white',
              'hover:bg-white/20 transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4ade80]',
              'disabled:opacity-50',
            ].join(' ')}
          >
            <GoogleLogo />
            <span>Sign up with Google</span>
          </button>
        </div>

        {/* Form centred vertically */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-10 pb-16">
          <h1
            className="text-5xl font-black text-white mb-10 tracking-widest"
            style={{ letterSpacing: '0.15em' }}
          >
            LOGIN
          </h1>

          <form onSubmit={handleLogin} noValidate className="w-full max-w-sm space-y-5">
            {/* Username */}
            <div className="space-y-1.5">
              <label htmlFor="username" className="block text-sm font-semibold text-white/80">
                Username
              </label>
              <div className="relative">
                <User className={iconBase} aria-hidden="true" />
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="e.g. nurse, doctor, admin…"
                  className={inputBase}
                  aria-required="true"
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
                  placeholder="Any password (demo)"
                  className={[inputBase, 'pr-12'].join(' ')}
                  aria-required="true"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#7ab894] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4ade80] rounded-full p-0.5"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword
                    ? <EyeOff className="w-5 h-5" />
                    : <Eye className="w-5 h-5" />
                  }
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <p className="text-sm text-red-300 font-medium" role="alert">{error}</p>
            )}

            {/* Demo hint */}
            <p className="text-xs text-[#7ab894] leading-relaxed">
              Demo mode: type any username containing a role keyword (nurse, doctor, admin, patient…) with any password.
            </p>

            {/* LOGIN button */}
            <button
              type="submit"
              className={[
                'w-full min-h-[52px] rounded-full',
                'bg-[#1a4d35] border border-[#2d6b4a]',
                'text-white text-base font-black tracking-widest uppercase',
                'hover:bg-[#245c41] transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4ade80]',
                'flex items-center justify-center gap-2',
              ].join(' ')}
            >
              LOGIN
            </button>
          </form>

          {/* Back to home */}
          <a
            href="/"
            className="mt-8 text-xs text-[#7ab894] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4ade80] rounded"
          >
            ← Back to public home
          </a>
        </div>

        {/* Footer disclaimer */}
        <div className="relative z-10 px-10 pb-6 text-center">
          <p className="text-[11px] text-[#5a9a72]">
            Decision support only. A clinician decides. · Demo data only.
          </p>
        </div>
      </div>
    </div>
  );
};
