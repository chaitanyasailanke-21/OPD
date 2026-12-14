import React from "react";
import { ShieldAlert } from "lucide-react";

export const DisclaimerBanner: React.FC = () => (
  <div className="bg-slate-950 dark:bg-[#060D1A] border-b border-slate-800 text-slate-200 text-xs px-4 py-2 flex items-center gap-2">
    <ShieldAlert className="w-3.5 h-3.5 text-green-400 shrink-0" aria-hidden="true" />
    <span>
      <strong className="text-green-300">Clinical Governance:</strong>{" "}
      AI provides decision support only. Final clinical decisions are made by qualified healthcare professionals.
    </span>
  </div>
);