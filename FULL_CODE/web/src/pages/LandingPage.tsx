/**
 * LandingPage — W5.1-W5.5 rewrite.
 * - Primary action: "I'm on my way / Emergency" → /arriving
 * - Secondary: Staff login
 * - 108/112 visible immediately
 * - Full nav (handled by PublicLayout)
 * - Two-column service list, no placeholder images
 * - Three-step "how it works" on hero right
 * - No duplicate copy
 */
import React from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle, Navigation, ClipboardList,
  LogIn,
} from "lucide-react";

const BRAND = "#1a4d35";

const DEPARTMENTS = [
  "Emergency/Casualty", "General Medicine", "Paediatrics", "Obstetrics & Gynaecology",
  "General Surgery", "Orthopaedics", "ENT", "Ophthalmology", "Dermatology", "Psychiatry",
  "Dental", "Cardiology", "Pulmonology/Chest & TB",
];

const STEPS = [
  { num: "1", icon: <AlertCircle className="w-6 h-6" />, title: "Report arrival", desc: "Share what support you may need before arrival.", to: "/arriving", cta: "Start" },
  { num: "2", icon: <Navigation className="w-6 h-6" />,  title: "Share location",  desc: "Choose whether to share your location with staff.", to: "/arriving", cta: "Share" },
  { num: "3", icon: <ClipboardList className="w-6 h-6" />, title: "Get registered", desc: "Staff receive your arrival details and assess you on arrival.", to: "/arriving", cta: "Review" },
];

export const LandingPage: React.FC = () => (
  <>
    {/* Hero */}
    <section
      aria-label="Hero"
      className="relative min-h-[520px] flex items-center"
      style={{ background: BRAND }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">

          {/* Left: headline + CTAs */}
          <div className="space-y-6">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-green-400">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" aria-hidden="true" />
              Government Hospital
            </span>
            <h1 className="text-4xl sm:text-5xl font-black text-white leading-tight">
              Emergency care,<br />any time.
            </h1>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/arriving"
                className="inline-flex items-center gap-2 min-h-[52px] px-6 rounded-xl font-bold text-white text-base shadow-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                style={{ background: BRAND }}
              >
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
                I'm on my way — Emergency
              </Link>
              <Link
                to="/staff/login"
                className="inline-flex items-center gap-2 min-h-[52px] px-5 rounded-xl font-semibold text-white text-sm transition-colors border border-white/20 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                Staff login
              </Link>
            </div>
            <p className="text-green-300 font-semibold text-sm">
              Life-threatening emergency? Call <strong className="text-white">108</strong> or <strong className="text-white">112</strong> first.
            </p>
          </div>

          {/* Right: how it works */}
          <div className="space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-green-400">How it works</h2>
            {STEPS.map(s => (
              <Link
                key={s.num}
                to={s.to}
                className="flex items-start gap-4 p-4 rounded-xl border border-white/10 hover:border-white/25 hover:bg-white/5 transition-colors group"
              >
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-black text-white shrink-0"
                  style={{ background: BRAND }}
                  aria-hidden="true"
                >
                  {s.num}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-white text-sm">{s.title}</p>
                  <p className="text-white/60 text-xs mt-0.5">{s.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>

    {/* Services */}
    <section aria-label="Services" className="py-16 bg-white dark:bg-slate-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 mb-8">Services</h2>
        <ul className="grid gap-2 text-sm text-slate-700 dark:text-slate-200 sm:grid-cols-2">{DEPARTMENTS.map(department => <li key={department} className="border-b border-slate-200 py-2 dark:border-slate-700">{department}</li>)}</ul>
      </div>
    </section>

    {/* Footer */}
    <footer className="bg-[#1a4d35] text-white/70 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <span>© {new Date().getFullYear()} Government Hospital TriageIQ</span>
        <div className="flex flex-wrap gap-x-4 gap-y-2 items-center">
          <Link to="/terms"    className="hover:text-white transition-colors">Terms</Link>
          <Link to="/privacy"  className="hover:text-white transition-colors">Privacy</Link>
          <Link to="/contact"  className="hover:text-white transition-colors">Contact</Link>
          <span className="font-semibold text-white">Emergency: 108 or 112</span>
        </div>
      </div>
    </footer>
  </>
);
