import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  useEffect(() => { if (!localStorage.getItem('cookieChoice')) setVisible(true); }, []);
  function accept(choice: 'necessary' | 'all') { localStorage.setItem('cookieChoice', choice); setVisible(false); }
  if (!visible) return null;
  return (
    <div role="dialog" aria-label="Cookie consent" className="fixed bottom-0 inset-x-0 z-50 bg-[#12263F] text-white px-4 py-4 shadow-lg">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center gap-4 justify-between">
        <p className="text-sm leading-relaxed flex-1">We use cookies to improve your experience. Essential cookies are always enabled.{' '}<Link to="/cookies" className="underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded">Learn more</Link></p>
        <div className="flex gap-2 flex-shrink-0">
          <button onClick={() => accept('necessary')} className="min-h-[44px] px-4 border border-white/40 rounded-lg text-sm hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Accept necessary only</button>
          <button onClick={() => accept('all')} className="min-h-[44px] px-4 bg-[#0B5FA5] rounded-lg text-sm hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Accept all</button>
          <Link to="/cookies" className="min-h-[44px] px-3 inline-flex items-center text-sm text-white/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded">Customise</Link>
        </div>
      </div>
    </div>
  );
}
