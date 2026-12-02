import React, { useEffect, useRef } from 'react';
import { WifiOff, Check, X, RefreshCw } from 'lucide-react';
export function OfflinePage() {
  const h1Ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { document.title = 'You are offline — Arundhathi Hospital'; h1Ref.current?.focus(); }, []);
  return (
    <main id="main-content" className="max-w-2xl mx-auto px-4 py-16 space-y-8">
      <div className="flex gap-3 items-center"><WifiOff className="w-7 h-7 text-[#5B6B7F]" aria-hidden="true" /><h1 ref={h1Ref} tabIndex={-1} className="text-[28px] font-semibold text-[#12263F] outline-none">You are offline</h1></div>
      <p className="text-[#5B6B7F]">Some features are still available without an internet connection.</p>
      <div className="grid sm:grid-cols-2 gap-6">
        <div><p className="text-sm font-semibold text-[#12263F] mb-3">What still works</p><ul className="space-y-2">{['View saved appointments','Read your care plan','View your medicine schedule'].map(t=><li key={t} className="flex items-center gap-2 text-[#12263F] text-sm"><Check className="w-4 h-4 text-green-600 flex-shrink-0" aria-hidden="true" />{t}</li>)}</ul></div>
        <div><p className="text-sm font-semibold text-[#12263F] mb-3">Needs internet</p><ul className="space-y-2">{['Book new appointments','Video consultation','Live triage queue'].map(t=><li key={t} className="flex items-center gap-2 text-[#5B6B7F] text-sm"><X className="w-4 h-4 text-red-500 flex-shrink-0" aria-hidden="true" />{t}</li>)}</ul></div>
      </div>
      <div className="border border-[#CBD5E1] rounded-lg p-4 bg-[#F7F9FC]"><p className="text-sm font-semibold text-[#12263F]">Emergency? Call 108 (ambulance) or 112 (emergency services)</p></div>
      <button onClick={() => window.location.reload()} className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] text-[#12263F] rounded-lg hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] text-sm font-medium"><RefreshCw className="w-4 h-4" aria-hidden="true" /> Retry connection</button>
    </main>
  );
}
