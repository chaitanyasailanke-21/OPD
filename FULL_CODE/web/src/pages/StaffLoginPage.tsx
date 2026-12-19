import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Hospital } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getDefaultRouteForRole } from '../config/roles';

export const StaffLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginAsDemo, isAuthenticated, user, signedOutMessage } = useAuth();
  const [error, setError] = useState('');
  const [busyRole, setBusyRole] = useState<'nurse' | 'admin' | null>(null);

  useEffect(() => { document.title = 'Staff Access — Chandrapuri Government Hospital'; }, []);

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname;
    navigate(from ?? getDefaultRouteForRole(user.role), { replace: true });
  }, [isAuthenticated, user, navigate, location.state]);

  async function continueAs(role: 'nurse' | 'admin') {
    setError('');
    setBusyRole(role);
    try {
      await loginAsDemo(role);
    } catch {
      setError('Could not start the local demo session. Make sure the local app is running on this computer.');
    } finally {
      setBusyRole(null);
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F4F5F6] text-[#111827] dark:bg-[#111312] dark:text-[#F3F4F6] md:grid-cols-12" style={{ fontFamily: 'Lato, sans-serif' }}>
      <main className="flex flex-col justify-between gap-8 border-b border-[#D1D5DB] bg-white p-8 dark:border-[#2E3330] dark:bg-[#181B19] md:col-span-5 md:border-b-0 md:border-r lg:p-12">
        <div className="my-auto mx-auto flex w-full max-w-sm flex-col gap-5">
          <div className="flex items-center gap-3 border-b border-[#D1D5DB] pb-3 dark:border-[#2E3330]">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#14532D] text-white">
              <Hospital className="h-[22px] w-[22px]" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-semibold leading-7">Staff Access</h1>
              <p className="text-xs leading-4 text-[#4B5563] dark:text-[#9CA3AF]">Chandrapuri Government Hospital</p>
            </div>
          </div>

          {signedOutMessage && <div role="status" className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">{signedOutMessage}</div>}
          <p className="text-sm text-[#4B5563] dark:text-[#9CA3AF]">Local synthetic-data demo. Choose a role to continue; no password is required.</p>

          <div className="flex flex-col gap-3">
            <button type="button" onClick={() => void continueAs('nurse')} disabled={busyRole !== null} className="min-h-12 w-full rounded bg-[#14532D] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1A4D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2 disabled:opacity-60 dark:bg-[#4ADE80] dark:text-[#052E16] dark:hover:bg-[#22C55E]">
              {busyRole === 'nurse' ? 'Opening Nurse view…' : 'Continue as Nurse'}
            </button>
            <button type="button" onClick={() => void continueAs('admin')} disabled={busyRole !== null} className="min-h-12 w-full rounded border border-[#14532D] px-4 py-3 text-sm font-semibold text-[#14532D] hover:bg-[#F0FDF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2 disabled:opacity-60 dark:border-[#4ADE80] dark:text-[#4ADE80] dark:hover:bg-[#14251B]">
              {busyRole === 'admin' ? 'Opening Admin view…' : 'Continue as Admin'}
            </button>
          </div>

          {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
          <div className="flex items-center justify-center border-t border-[#D1D5DB] pt-3 dark:border-[#2E3330]">
            <Link to="/" className="inline-flex min-h-11 items-center px-3 text-xs font-medium text-[#14532D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] dark:text-[#4ADE80]">Return to Home</Link>
          </div>
        </div>
      </main>

      <div className="relative flex min-h-[320px] items-center justify-center overflow-hidden bg-[#E5F3EF] p-6 dark:bg-[#1E3028] md:col-span-7 md:min-h-screen md:p-10">
        <img src="/staff-login-heart.png" alt="Green anatomical heart illustration" className="h-auto max-h-[62vh] w-[72%] max-w-[520px] object-contain" />
      </div>
    </div>
  );
};
