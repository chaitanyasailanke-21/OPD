import React, { useEffect, useRef } from 'react';
import { Wrench, Phone } from 'lucide-react';
export function MaintenancePage() {
  const h1Ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { document.title = 'Maintenance — Government Hospital'; h1Ref.current?.focus(); }, []);
  return (
    <main id="main-content" className="max-w-2xl mx-auto px-4 py-16 space-y-6">
      <div className="flex gap-3 items-center"><Wrench className="w-7 h-7 text-[#0B5FA5]" aria-hidden="true" /><h1 ref={h1Ref} tabIndex={-1} className="text-[28px] font-semibold text-[#12263F] outline-none">We will be back soon</h1></div>
      <p className="text-[#5B6B7F] leading-relaxed">The site is currently undergoing scheduled maintenance. We apologise for the inconvenience.</p>
      <p className="text-[#5B6B7F] text-sm">Expected back online: <span className="font-semibold text-[#12263F]">[Time placeholder — to be updated]</span></p>
      <div className="border-l-4 border-red-500 bg-red-50 p-4 rounded-r-lg"><p className="font-semibold text-[#12263F] flex items-center gap-2"><Phone className="w-4 h-4 text-red-600" aria-hidden="true" />For emergencies, call 108 (ambulance) or 112 (emergency services)</p><p className="text-sm text-[#5B6B7F] mt-1">Hospital phone: <span className="font-semibold">[To be confirmed]</span></p></div>
    </main>
  );
}
