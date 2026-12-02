import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Home, LogIn } from 'lucide-react';
export function ForbiddenPage() {
  const h1Ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { document.title = 'Access denied — Government Hospital'; h1Ref.current?.focus(); }, []);
  return (
    <main id="main-content" className="max-w-2xl mx-auto px-4 py-16 space-y-6">
      <div className="flex gap-3 items-center"><Lock className="w-7 h-7 text-[#0B5FA5]" aria-hidden="true" /><h1 ref={h1Ref} tabIndex={-1} className="text-[28px] font-semibold text-[#12263F] outline-none">Access denied</h1></div>
      <p className="text-[#5B6B7F] leading-relaxed">You do not have permission to view this page.</p>
      <p className="text-[#5B6B7F] leading-relaxed">This page is only available to specific roles. If you think this is an error, please log in with the correct account or contact your administrator.</p>
      <div className="flex gap-3 flex-wrap">
        <Link to="/" className="inline-flex items-center gap-2 min-h-[44px] px-4 bg-[#0B5FA5] text-white rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] text-sm font-medium"><Home className="w-4 h-4" aria-hidden="true" /> Go to home</Link>
        <Link to="/staff/login" className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] text-[#12263F] rounded-lg hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] text-sm font-medium"><LogIn className="w-4 h-4" aria-hidden="true" /> Log in</Link>
      </div>
    </main>
  );
}
