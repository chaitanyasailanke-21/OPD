/**
 * LandingPage — W5.1-W5.5 rewrite.
 * - Primary action: "I'm on my way / Emergency" → /emergency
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
  Heart, FlaskConical, Stethoscope, BedDouble,
  Baby, Eye, Ear, Bone, Brain, LogIn,
} from "lucide-react";
import { HOSPITAL_CONFIG } from "../config/hospital";

const BRAND = "#1a4d35";

const SERVICES = [
  { icon: <AlertCircle className="w-5 h-5" />, name: "Emergency & Trauma", desc: "24-hour emergency care and trauma stabilisation" },
  { icon: <Heart className="w-5 h-5" />,        name: "Cardiology",         desc: "Heart disease, ECG, echocardiography, cath lab" },
  { icon: <Brain className="w-5 h-5" />,         name: "Neurology",          desc: "Stroke, seizure, nerve disorders" },
  { icon: <Stethoscope className="w-5 h-5" />,   name: "General Medicine",   desc: "Outpatient consultations and common illnesses" },
  { icon: <Baby className="w-5 h-5" />,          name: "Paediatrics",        desc: "Child health, neonatal care, vaccines" },
  { icon: <Bone className="w-5 h-5" />,          name: "Orthopaedics",       desc: "Fractures, joint replacement, sports injuries" },
  { icon: <FlaskConical className="w-5 h-5" />,  name: "Laboratory",         desc: "Blood tests, pathology, microbiology" },
  { icon: <Eye className="w-5 h-5" />,           name: "Ophthalmology",      desc: "Eye care, cataract surgery, vision tests" },
  { icon: <Ear className="w-5 h-5" />,           name: "ENT",                desc: "Ear, nose and throat conditions" },
  { icon: <BedDouble className="w-5 h-5" />,     name: "Inpatient Wards",    desc: "General, ICU, HDU and isolation beds" },
];

const STEPS = [
  { num: "1", icon: <AlertCircle className="w-6 h-6" />, title: "Report severity", desc: "Describe what is happening via the emergency form.", to: "/emergency", cta: "Start" },
  { num: "2", icon: <Navigation className="w-6 h-6" />,  title: "Share location",  desc: "Allow location access so we can track your ambulance.", to: "/emergency", cta: "Share" },
  { num: "3", icon: <ClipboardList className="w-6 h-6" />, title: "Get registered", desc: "Triage staff receive your details before you arrive.", to: "/arrive/demo", cta: "Track" },
];

export const LandingPage: React.FC = () => (
  <>
    {/* Hero */}
    <section
      aria-label="Hero"
      className="relative min-h-[520px] flex items-center"
      style={{ background: "linear-gradient(120deg,#0a1628 0%,#0d2b1c 60%,#1a4d35 100%)" }}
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
                to="/emergency"
                className="inline-flex items-center gap-2 min-h-[52px] px-6 rounded-xl font-bold text-white text-base shadow-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                style={{ background: "#c0392b" }}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {SERVICES.map(s => (
            <div key={s.name} className="flex items-start gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/50">
              <span className="shrink-0 mt-0.5" style={{ color: BRAND }} aria-hidden="true">{s.icon}</span>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">{s.name}</p>
                <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* Footer */}
    <footer className="bg-[#0a1628] text-white/70 py-8">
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
