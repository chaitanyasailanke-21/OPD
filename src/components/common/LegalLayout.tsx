import React from 'react';
import { Printer } from 'lucide-react';

export interface LegalSection { id: string; label: string; }
interface Props { title: string; version: string; lastUpdated: string; sections?: LegalSection[]; children: React.ReactNode; }

export function LegalLayout({ title, version, lastUpdated, sections = [], children }: Props) {
  return (
    <main id="main-content" className="min-h-screen bg-[#F7F9FC]">
      <div className="bg-amber-50 border-b border-amber-300 px-4 py-3 text-sm text-amber-900 no-print">
        <strong>⚠ Prototype for demonstration only.</strong> This document must be reviewed by a qualified legal professional before real use.
      </div>
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 no-print">
          <div>
            <h1 className="text-[28px] font-semibold text-[#12263F]">{title}</h1>
            <p className="text-sm text-[#5B6B7F] mt-1">Version {version} · Last updated: {lastUpdated}</p>
          </div>
          <button onClick={() => window.print()} className="no-print inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] rounded-lg text-[#12263F] text-sm hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] flex-shrink-0">
            <Printer className="w-4 h-4" aria-hidden="true" /> Print
          </button>
        </div>
        <div className="lg:flex lg:gap-10">
          {sections.length > 0 && (
            <aside className="no-print lg:w-56 flex-shrink-0 mb-8 lg:mb-0">
              <div className="lg:sticky lg:top-8">
                <p className="text-xs font-semibold text-[#5B6B7F] uppercase tracking-wide mb-3">On this page</p>
                <nav aria-label="Page sections">
                  <ul className="space-y-1">
                    {sections.map(s => (
                      <li key={s.id}><a href={`#section-${s.id}`} className="block text-sm text-[#0B5FA5] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] rounded py-0.5">{s.label}</a></li>
                    ))}
                  </ul>
                </nav>
              </div>
            </aside>
          )}
          <article className="legal-content flex-1 space-y-8">{children}</article>
        </div>
        <footer className="mt-12 pt-6 border-t border-[#CBD5E1]">
          <p className="text-sm text-[#5B6B7F]">Decision support only. A clinician decides.</p>
        </footer>
      </div>
      <style>{`@media print{.no-print{display:none!important}.legal-content{max-width:100%}}`}</style>
    </main>
  );
}

export function LegalSectionBlock({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 id={`section-${id}`} className="text-[20px] font-semibold text-[#12263F] mb-3">{title}</h2>
      <div className="space-y-3 text-[#12263F] leading-relaxed text-[16px]">{children}</div>
    </section>
  );
}
