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
import { AlertCircle } from "lucide-react";

const BRAND = "#14532D";

const DEPARTMENTS = [
  "Emergency/Casualty", "General Medicine", "Paediatrics", "Obstetrics & Gynaecology",
  "General Surgery", "Orthopaedics", "ENT", "Ophthalmology", "Dermatology", "Psychiatry",
  "Dental", "Cardiology", "Pulmonology/Chest & TB",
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
              Chandrapuri District Hospital
            </span>
            <h1 className="text-4xl sm:text-5xl font-black text-white leading-tight">
              Emergency care,<br />when you need it.
            </h1>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/arriving"
                className="inline-flex items-center gap-2 min-h-[52px] px-6 rounded-xl font-bold text-white text-base shadow-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                style={{ background: '#B42318' }}
              >
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
                I'm on my way — Emergency
              </Link>
            </div>
            <p className="text-green-300 font-semibold text-sm">
              Life-threatening emergency? Call <strong className="text-white">108</strong> or <strong className="text-white">112</strong> first.
            </p>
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
        <span>© {new Date().getFullYear()} Chandrapuri District Hospital</span>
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
