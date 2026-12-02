import React from 'react';
import { ShieldAlert, Database, Activity, CheckCircle2 } from 'lucide-react';

export const DisclaimerBanner: React.FC = () => {
  return (
    <div className="bg-slate-950 dark:bg-[#060D1A] border-b border-slate-800 text-slate-200 text-xs px-4 py-1.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
      {/* Clinical Governance Disclaimer */}
      <div className="flex items-center gap-2">
        <ShieldAlert className="w-3.5 h-3.5 text-teal-400 shrink-0" />
        <span className="font-medium text-slate-300">
          <strong className="text-teal-300 font-semibold">Clinical Governance Notice:</strong> AI provides decision support only. Final clinical decisions are made by qualified healthcare professionals.
        </span>
      </div>

      {/* Ekansh-inspired Real-Time Vitals Ribbon & ECG Trace */}
      <div className="hidden xl:flex items-center gap-4 bg-slate-900/90 px-3 py-0.5 rounded-md border border-slate-800/80 text-[11px] font-mono">
        <div className="flex items-center gap-1.5 text-cyan-400">
          <span className="text-slate-500 font-sans text-[10px] font-bold">HR</span>
          <span className="font-bold text-cyan-300">72</span>
          <span className="text-[9px] text-slate-500">bpm</span>
        </div>

        <div className="flex items-center gap-1.5 text-emerald-400">
          <span className="text-slate-500 font-sans text-[10px] font-bold">SpO₂</span>
          <span className="font-bold text-emerald-300">99%</span>
        </div>

        <div className="flex items-center gap-1.5 text-teal-300">
          <span className="text-slate-500 font-sans text-[10px] font-bold">BP</span>
          <span className="font-bold text-teal-200">118/76</span>
        </div>

        {/* Subtle ECG Waveform SVG */}
        <div className="w-24 h-4 flex items-center overflow-hidden">
          <svg className="w-full h-full text-teal-400/80" viewBox="0 0 100 20" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M0 10 L25 10 L30 10 L33 4 L36 17 L40 2 L44 14 L47 10 L55 10 L60 10 L63 4 L66 17 L70 2 L74 14 L77 10 L100 10" />
          </svg>
        </div>

        {/* ABDM & ABHA simulated compliance badge */}
        <div className="flex items-center gap-1 text-[10px] text-slate-400 border-l border-slate-800 pl-2 font-sans">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>ABDM & ABHA Compliant</span>
        </div>
      </div>
      
      {/* Demo Pill & Hackathon Tag */}
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
          <Database className="w-3 h-3 text-amber-400" />
          DEMO DATA — NOT REAL PATIENT RECORDS
        </span>
        <span className="text-[11px] text-slate-400 hidden md:inline">
          PS-01 Hackathon Prototype
        </span>
      </div>
    </div>
  );
};
