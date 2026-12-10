/**
 * Intro.tsx — Premium loading screen for Government Hospital
 * Full-screen brand intro: forest green radial gradient, medical emblem,
 * calligraphic "Government Hospital" wordmark, animated fade.
 */

import React, { useEffect, useRef, useState } from 'react';
import { BRAND } from '../../config/hospital';

const SESSION_KEY = 'intro-seen';

interface IntroProps { onComplete: () => void; }

/* ── Medical Emblem SVG ─────────────────────────────────────────────────────
   Stethoscope-inspired shield with a medical cross.
   Colors: mint green on deep forest green.
*/
const MedicalEmblem: React.FC<{ size?: number }> = ({ size = 90 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    aria-hidden="true"
  >
    {/* Outer circle ring */}
    <circle cx="50" cy="50" r="46" stroke="rgba(74,222,128,0.25)" strokeWidth="1.5" />
    <circle cx="50" cy="50" r="40" stroke="rgba(74,222,128,0.15)" strokeWidth="1" />

    {/* Shield body */}
    <path
      d="M50 12 L78 22 L78 48 Q78 70 50 86 Q22 70 22 48 L22 22 Z"
      fill="rgba(26,77,53,0.90)"
      stroke="rgba(74,222,128,0.60)"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />

    {/* Inner shield glow */}
    <path
      d="M50 18 L73 27 L73 48 Q73 67 50 80 Q27 67 27 48 L27 27 Z"
      fill="rgba(45,107,74,0.50)"
    />

    {/* Medical cross — vertical */}
    <rect x="45.5" y="29" width="9" height="28" rx="2" fill="rgba(74,222,128,0.90)" />
    {/* Medical cross — horizontal */}
    <rect x="36" y="38.5" width="28" height="9" rx="2" fill="rgba(74,222,128,0.90)" />

    {/* Small stethoscope arc hint at bottom */}
    <path
      d="M42 62 Q42 70 50 70 Q58 70 58 62"
      stroke="rgba(74,222,128,0.55)"
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
    />
    <circle cx="50" cy="70" r="2.5" fill="rgba(74,222,128,0.55)" />

    {/* Subtle star/sparkle top-right */}
    <circle cx="68" cy="26" r="2" fill="rgba(74,222,128,0.35)" />
    <circle cx="74" cy="34" r="1.2" fill="rgba(74,222,128,0.20)" />
  </svg>
);

/* ── Calligraphic wordmark via SVG text ─────────────────────────────────────
   Uses Google Fonts "Dancing Script" loaded at runtime for the
   flowing calligraphic style requested.
*/
const CalligraphicWordmark: React.FC = () => (
  <div className="flex flex-col items-center gap-1 select-none">
    {/* Load Dancing Script once — inline so it works without index.html changes */}
    <style>{`@import url('https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&display=swap');`}</style>

    <span
      style={{
        fontFamily: "'Dancing Script', cursive",
        fontSize: '3.2rem',
        fontWeight: 700,
        color: '#ffffff',
        lineHeight: 1.1,
        letterSpacing: '0.02em',
        textShadow: '0 2px 20px rgba(74,222,128,0.35), 0 0 60px rgba(74,222,128,0.12)',
      }}
    >
      Government Hospital
    </span>

    <span
      style={{
        fontFamily: "'Inter', sans-serif",
        fontSize: '0.72rem',
        fontWeight: 500,
        color: 'rgba(74,222,128,0.70)',
        letterSpacing: '0.30em',
        textTransform: 'uppercase',
      }}
    >
      {`Public Healthcare · ${BRAND.shortName}`}
    </span>
  </div>
);

/* ── Animated particles (subtle floating dots) ───────────────────────────── */
const Particles: React.FC = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
    {[
      { x: '15%', y: '20%', size: 3, delay: '0s',    dur: '4s'  },
      { x: '80%', y: '15%', size: 2, delay: '0.5s',  dur: '5s'  },
      { x: '60%', y: '75%', size: 4, delay: '1s',    dur: '3.5s'},
      { x: '25%', y: '65%', size: 2, delay: '1.5s',  dur: '4.5s'},
      { x: '90%', y: '55%', size: 3, delay: '0.8s',  dur: '6s'  },
      { x: '10%', y: '45%', size: 2, delay: '2s',    dur: '4s'  },
      { x: '45%', y: '10%', size: 3, delay: '0.3s',  dur: '5.5s'},
      { x: '70%', y: '85%', size: 2, delay: '1.2s',  dur: '3.8s'},
    ].map((p, i) => (
      <div
        key={i}
        className="absolute rounded-full"
        style={{
          left: p.x,
          top: p.y,
          width: p.size,
          height: p.size,
          background: 'rgba(74,222,128,0.40)',
          animation: `floatDot ${p.dur} ${p.delay} ease-in-out infinite alternate`,
        }}
      />
    ))}
    <style>{`
      @keyframes floatDot {
        from { transform: translateY(0px); opacity: 0.3; }
        to   { transform: translateY(-12px); opacity: 0.7; }
      }
    `}</style>
  </div>
);

/* ── Intro component ─────────────────────────────────────────────────────── */
export const Intro: React.FC<IntroProps> = ({ onComplete }) => {
  const [visible,  setVisible]  = useState(false);
  const [leaving,  setLeaving]  = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setLeaving(true);
    setTimeout(onComplete, 400);
  };

  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    timerRef.current = setTimeout(dismiss, 2800);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') dismiss();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      cancelAnimationFrame(raf);
      if (timerRef.current) clearTimeout(timerRef.current);
      window.removeEventListener('keydown', handleKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Government Hospital"
      className={[
        'fixed inset-0 z-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden',
        'transition-opacity motion-reduce:transition-none duration-400',
        leaving ? 'opacity-0' : visible ? 'opacity-100' : 'opacity-0',
      ].join(' ')}
      style={{
        background: 'radial-gradient(ellipse 80% 70% at 50% 40%, #1a4d35 0%, #0f3024 45%, #0a1e14 100%)',
        transitionDuration: '400ms',
      }}
      onClick={dismiss}
      title="Click or press Esc to enter"
    >
      {/* Subtle vignette overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 100% 100% at 50% 50%, transparent 40%, rgba(0,0,0,0.45) 100%)' }}
        aria-hidden="true"
      />

      {/* Floating particles */}
      <Particles />

      {/* Horizontal shimmer line */}
      <div
        className="absolute left-0 right-0 h-px pointer-events-none"
        style={{
          top: '50%',
          background: 'linear-gradient(90deg, transparent 0%, rgba(74,222,128,0.20) 30%, rgba(74,222,128,0.40) 50%, rgba(74,222,128,0.20) 70%, transparent 100%)',
        }}
        aria-hidden="true"
      />

      {/* Main content — emblem + wordmark */}
      <div
        className={[
          'relative z-10 flex flex-col items-center gap-6',
          'transition-all motion-reduce:transition-none',
          'duration-[1400ms] ease-out',
          visible && !leaving
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-6 scale-95',
        ].join(' ')}
        style={{ transitionDelay: '80ms' }}
      >
        {/* Emblem glow ring */}
        <div className="relative flex items-center justify-center">
          <div
            className="absolute rounded-full"
            style={{
              width: 130,
              height: 130,
              background: 'radial-gradient(circle, rgba(74,222,128,0.18) 0%, transparent 70%)',
              animation: 'pulse 2.5s ease-in-out infinite',
            }}
            aria-hidden="true"
          />
          <style>{`@keyframes pulse { 0%,100%{transform:scale(1);opacity:0.6} 50%{transform:scale(1.08);opacity:1} }`}</style>
          <MedicalEmblem size={96} />
        </div>

        {/* Calligraphic hospital name */}
        <CalligraphicWordmark />

        {/* Thin divider line */}
        <div
          className={[
            'w-24 h-px transition-all duration-[1800ms] ease-out',
            visible && !leaving ? 'w-48 opacity-100' : 'w-0 opacity-0',
          ].join(' ')}
          style={{
            background: 'linear-gradient(90deg, transparent, rgba(74,222,128,0.60), transparent)',
            transitionDelay: '400ms',
          }}
          aria-hidden="true"
        />
      </div>

      {/* Skip hint */}
      <p
        className={[
          'absolute bottom-8 text-[11px] tracking-widest uppercase',
          'transition-opacity motion-reduce:transition-none duration-700',
          visible && !leaving ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
        style={{
          color: 'rgba(74,222,128,0.40)',
          fontFamily: "'Inter', sans-serif",
          transitionDelay: '1000ms',
        }}
        aria-hidden="true"
      >
        Click or press Esc to skip
      </p>
    </div>
  );
};

/* ── IntroGate ───────────────────────────────────────────────────────────── */
export const IntroGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const alreadySeen =
    typeof sessionStorage !== 'undefined' &&
    sessionStorage.getItem(SESSION_KEY) === '1';

  const [done, setDone] = useState(prefersReduced || alreadySeen || autostart);

  const handleComplete = () => {
    sessionStorage.setItem(SESSION_KEY, '1');
    setDone(true);
  };

  return (
    <>
      {children}
      {!done && <Intro onComplete={handleComplete} />}
    </>
  );
};

export default Intro;
