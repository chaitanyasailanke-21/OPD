/**
 * LandingPage — public home "/" route.
 * Colors matched from screenshots:
 *   Hero bg: #0d1f38 (dark navy)
 *   Steps bg: #e8f5ed (very light mint)
 *   Step cards: white with mint accent
 *   Services bg: #f8fffe (near-white)
 *   Service card image bg: #112240 (dark navy)
 *   Footer: #0a1628 (deepest navy)
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { PhoneCall, AlertCircle, Navigation, ClipboardList, ChevronRight, LogIn } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Logo } from '../components/brand/Logo';
import { HospitalImage } from '../components/common/HospitalImage';
import { HOSPITAL_CONFIG } from '../config/hospital';

/* Exact colors from screenshots */
const NAVY_DEEP   = '#0a1628';
const NAVY_MID    = '#0d1f38';
const NAVY_CARD   = '#112240';
const MINT_BG     = '#e8f5ed';
const GREEN_MID   = '#1a4d35';
const GREEN_ACC   = '#2d6b4a';
const GREEN_TEXT  = '#1a6b46';
const GREEN_STEP  = '#0e7a4e';

/* ── Hero ─────────────────────────────────────────────────────────────────── */
const HeroSection: React.FC = () => {
  const { t } = useLanguage();
  return (
    <section
      aria-label="Hero"
      className="relative min-h-[480px] sm:min-h-[560px] lg:min-h-[640px] flex items-center overflow-hidden"
      style={{ background: NAVY_MID }}
    >
      {/* Background photo */}
      <div className="absolute inset-0 w-full h-full pointer-events-none opacity-20" aria-hidden="true">
        <HospitalImage id="hero-building" priority className="w-full h-full" imgClassName="w-full h-full object-cover" />
      </div>
      {/* Gradient overlay */}
      <div className="absolute inset-0" style={{ background: `linear-gradient(100deg, ${NAVY_DEEP}F8 0%, ${NAVY_MID}D8 60%, ${NAVY_MID}90 100%)` }} aria-hidden="true" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-16 lg:py-24 w-full">
        <div className="max-w-xl">
          {/* Tag */}
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest mb-4" style={{ color: '#4ade80' }}>
            <span className="w-1.5 h-1.5 rounded-full animate-pulse bg-green-400" aria-hidden="true" />
            Government Hospital
          </span>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white leading-tight tracking-tight mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            {t('heroHeadline')}
          </h1>

          <p className="text-base sm:text-lg leading-relaxed mb-8 max-w-md" style={{ color: 'rgba(255,255,255,0.75)' }}>
            Government Hospital — providing round-the-clock emergency care and specialist services.
          </p>

          <div className="flex flex-wrap gap-3">
            {/* Login — primary CTA */}
            <Link
              to="/staff/login"
              className="inline-flex items-center gap-2 min-h-[52px] px-6 rounded-xl text-white text-base font-bold shadow-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              style={{ background: GREEN_MID, border: `1px solid ${GREEN_ACC}` }}
            >
              <LogIn className="w-5 h-5" aria-hidden="true" />
              Login
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ── Emergency steps ──────────────────────────────────────────────────────── */
const EmergencyStepsSection: React.FC = () => {
  const { t } = useLanguage();
  const steps = [
    { num: '1', icon: <AlertCircle  className="w-6 h-6" style={{ color: '#ef4444' }} />, title: t('step1Title'), desc: t('step1Desc') },
    { num: '2', icon: <Navigation   className="w-6 h-6" style={{ color: GREEN_STEP }} />, title: t('step2Title'), desc: t('step2Desc') },
    { num: '3', icon: <ClipboardList className="w-6 h-6" style={{ color: GREEN_STEP }} />, title: t('step3Title'), desc: t('step3Desc') },
  ];
  return (
    <section aria-label="What to do in an emergency" className="py-14 sm:py-20" style={{ background: MINT_BG }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <h2
          className="text-2xl sm:text-3xl font-black text-center mb-10 tracking-tight"
          style={{ color: NAVY_DEEP, fontFamily: "'Plus Jakarta Sans', sans-serif" }}
        >
          {t('stepsHeading')}
        </h2>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 list-none">
          {steps.map((s, i) => (
            <li
              key={i}
              className="relative bg-white rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow"
              style={{ border: '1px solid rgba(26,107,70,0.15)' }}
            >
              <span
                className="absolute -top-3.5 left-5 w-7 h-7 rounded-full text-white flex items-center justify-center text-xs font-black shadow"
                style={{ background: GREEN_STEP }}
                aria-hidden="true"
              >
                {s.num}
              </span>
              <div className="flex flex-col gap-3 pt-2">
                {s.icon}
                <h3 className="text-base font-bold" style={{ color: NAVY_DEEP }}>{s.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: GREEN_TEXT }}>{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

/* ── Services ─────────────────────────────────────────────────────────────── */
const ServicesSection: React.FC = () => {
  const { t } = useLanguage();
  return (
    <section aria-label="Hospital services" className="py-14 sm:py-20" style={{ background: '#ffffff' }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <h2
          className="text-2xl sm:text-3xl font-black text-center mb-10 tracking-tight"
          style={{ color: NAVY_DEEP, fontFamily: "'Plus Jakarta Sans', sans-serif" }}
        >
          {t('servicesHeading')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {HOSPITAL_CONFIG.services.map(service => (
            <div
              key={service.id}
              className="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
              style={{ border: '1px solid rgba(13,31,56,0.10)' }}
            >
              {/* Card image — dark navy bg matching screenshot */}
              <div className="relative h-44 overflow-hidden" style={{ background: NAVY_CARD }}>
                <HospitalImage
                  id={
                    service.id === 'emergency' ? 'emergency-entrance' :
                    service.id === 'icu'       ? 'icu' :
                    service.id === 'opd'       ? 'opd-lobby' : 'lab'
                  }
                  className="h-44 w-full group-hover:scale-105 transition-transform duration-500 opacity-60"
                  imgClassName="w-full h-full object-cover"
                />
                {/* Shield icon overlay matching screenshot placeholder */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <svg width="40" height="48" viewBox="0 0 24 28" aria-hidden="true" opacity="0.35">
                    <path d="M12 1 L22 5 L22 14 Q22 22 12 27 Q2 22 2 14 L2 5 Z" fill="none" stroke="#4ade80" strokeWidth="1.4" />
                    <path d="M11 7 h2 v14 h-2 Z M6 13 h12 v2 h-12 Z" fill="#4ade80" />
                  </svg>
                </div>
                {/* Service name on card */}
                <div className="absolute bottom-0 left-0 right-0 px-3 pb-2">
                  <p className="text-xs text-white/50 text-center"></p>
                </div>
              </div>
              <div className="p-4">
                <h3 className="text-sm font-bold mb-1" style={{ color: NAVY_DEEP }}>{service.label}</h3>
                <p className="text-xs leading-relaxed" style={{ color: '#475569' }}>{service.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

/* ── Footer ───────────────────────────────────────────────────────────────── */
const FooterSection: React.FC = () => {
  const { t } = useLanguage();
  return (
    <footer style={{ background: NAVY_DEEP }} className="text-white/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          <div className="sm:col-span-1">
            <div className="mb-3"><Logo size="sm" variant="dark" /></div>
            <p className="text-xs leading-relaxed max-w-xs" style={{ color: 'rgba(255,255,255,0.45)' }}>
              Providing 24 × 7 emergency and specialist care, round the clock.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: 'rgba(255,255,255,0.30)' }}>Information</h3>
            <ul className="space-y-2 text-sm">
              {[
                { to: '/about',      label: 'About'              },
                { to: '/terms',      label: t('footerTerms')     },
                { to: '/privacy',    label: t('footerPrivacy')   },
                { to: '/disclaimer', label: t('footerDisclaimer')},
                { to: '/faqs',       label: 'FAQs'               },
              ].map(l => (
                <li key={l.to}>
                  <Link to={l.to} className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded" style={{ color: 'rgba(255,255,255,0.60)' }}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: 'rgba(255,255,255,0.30)' }}>Staff Access</h3>
            <Link
              to="/staff/login"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              style={{ background: GREEN_MID, border: `1px solid ${GREEN_ACC}` }}
            >
              <LogIn className="w-4 h-4" aria-hidden="true" /> Login →
            </Link>
          </div>
        </div>
      </div>
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs" style={{ color: 'rgba(255,255,255,0.35)' }}>
          <span>{t('footerCopyright').replace('{year}', String(new Date().getFullYear()))}</span>
          <span>Decision support only. A clinician decides.</span>
        </div>
      </div>
                  <span style={{ color: "rgba(255,255,255,0.55)" }}>Emergency: <strong style={{ color: "#fff" }}>108</strong> or <strong style={{ color: "#fff" }}>112</strong></span>
    </footer>
  );
};

export const LandingPage: React.FC = () => (
  <>
    <HeroSection />
    <EmergencyStepsSection />
    <ServicesSection />
    <FooterSection />
  </>
);

