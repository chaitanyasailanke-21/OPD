import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ArrowLeft, Home, Calendar, HelpCircle, Phone } from 'lucide-react';
export function NotFoundPage() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const h1Ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { document.title = 'Page not found — Government Hospital'; h1Ref.current?.focus(); }, []);
  function handleSearch(e: React.FormEvent) { e.preventDefault(); if (query.trim()) navigate(`/faqs?q=${encodeURIComponent(query.trim())}`); }
  return (
    <main id="main-content" className="max-w-2xl mx-auto px-4 py-16 space-y-8">
      <div><h1 ref={h1Ref} tabIndex={-1} className="text-[28px] font-semibold text-[#12263F] mb-2 outline-none">Page not found</h1><p className="text-[#5B6B7F]">The page you were looking for does not exist or has moved.</p></div>
      <form onSubmit={handleSearch} className="flex gap-2">
        <label htmlFor="search-404" className="sr-only">Search</label>
        <input id="search-404" type="text" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search for help..." className="flex-1 min-h-[44px] border border-[#CBD5E1] rounded-lg px-4 text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
        <button type="submit" className="min-h-[44px] px-4 bg-[#0B5FA5] text-white rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"><Search className="w-5 h-5" aria-label="Search" /></button>
      </form>
      <nav aria-label="Quick links">
        <p className="text-sm font-semibold text-[#5B6B7F] mb-3 uppercase tracking-wide">Quick links</p>
        <ul className="space-y-2">
          {[{to:'/',icon:Home,label:'Home'},{to:'/app/appointments',icon:Calendar,label:'Appointments'},{to:'/faqs',icon:HelpCircle,label:'FAQs'},{to:'/contact',icon:Phone,label:'Contact'}].map(({to,icon:Icon,label})=>(
            <li key={to}><Link to={to} className="inline-flex items-center gap-2 min-h-[44px] text-[#0B5FA5] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] rounded"><Icon className="w-4 h-4" aria-hidden="true" /> {label}</Link></li>
          ))}
        </ul>
      </nav>
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-2 min-h-[44px] text-[#5B6B7F] hover:text-[#12263F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] rounded"><ArrowLeft className="w-4 h-4" aria-hidden="true" /> Go back</button>
    </main>
  );
}
