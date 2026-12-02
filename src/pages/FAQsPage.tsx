import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, Phone } from 'lucide-react';
import { FAQS, FAQ_CATEGORIES, type FAQCategory } from '../data/faqData';

export function FAQsPage() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const [activeTab, setActiveTab] = useState<FAQCategory | 'All'>('All');
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => { document.title = 'FAQs — Government Hospital'; }, []);

  const filtered = FAQS.filter(faq => {
    const matchSearch =
      !search ||
      faq.question.toLowerCase().includes(search.toLowerCase()) ||
      faq.answer.toLowerCase().includes(search.toLowerCase()) ||
      faq.keywords.some(k => k.toLowerCase().includes(search.toLowerCase()));
    const matchTab = activeTab === 'All' || faq.category === activeTab;
    return matchSearch && matchTab;
  });

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map(f => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };

  return (
    <main id="main-content" className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      {/* eslint-disable-next-line react/no-danger */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <h1 className="text-[28px] font-semibold text-[#12263F]">Frequently Asked Questions</h1>

      {/* Emergency banner */}
      {(activeTab === 'Emergencies' || activeTab === 'All') && (
        <div className="border-l-4 border-red-500 bg-red-50 p-4 rounded-r-lg flex items-start gap-3">
          <Phone className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold text-red-900">
              Emergency? Call 108 (ambulance) or 112 (emergency services)
            </p>
            <p className="text-sm text-red-700 mt-0.5">Available 24/7, free from any phone.</p>
          </div>
        </div>
      )}

      <div>
        <label htmlFor="faq-search" className="sr-only">Search FAQs</label>
        <input
          id="faq-search"
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search FAQs..."
          className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-4 text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]"
        />
      </div>

      <div className="flex gap-2 flex-wrap" role="tablist" aria-label="FAQ categories">
        {(['All', ...FAQ_CATEGORIES] as const).map(cat => (
          <button
            key={cat}
            role="tab"
            aria-selected={activeTab === cat}
            onClick={() => setActiveTab(cat as FAQCategory | 'All')}
            className={[
              'min-h-[44px] px-4 rounded-lg text-sm font-medium border transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]',
              activeTab === cat
                ? 'bg-[#0B5FA5] text-white border-[#0B5FA5]'
                : 'border-[#CBD5E1] text-[#12263F] hover:bg-[#F7F9FC]',
            ].join(' ')}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-[#5B6B7F] py-8 text-center">No FAQs match your search.</p>
      ) : (
        <div className="space-y-2">
          {filtered.map(faq => (
            <div key={faq.id} className="border border-[#CBD5E1] rounded-lg bg-white">
              <button
                onClick={() => setOpenId(openId === faq.id ? null : faq.id)}
                className="w-full text-left p-4 flex justify-between items-start gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] rounded-lg"
                aria-expanded={openId === faq.id}
                aria-controls={`faq-answer-${faq.id}`}
              >
                <span className="font-medium text-[#12263F]">{faq.question}</span>
                {openId === faq.id
                  ? <ChevronUp className="w-5 h-5 text-[#5B6B7F] flex-shrink-0 mt-0.5" aria-hidden="true" />
                  : <ChevronDown className="w-5 h-5 text-[#5B6B7F] flex-shrink-0 mt-0.5" aria-hidden="true" />
                }
              </button>
              {openId === faq.id && (
                <div
                  id={`faq-answer-${faq.id}`}
                  className="px-4 pb-4 text-[#12263F] leading-relaxed text-sm"
                >
                  {faq.answer}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="border border-[#CBD5E1] rounded-lg p-6 bg-[#F7F9FC]">
        <p className="font-semibold text-[#12263F] mb-1">Still need help?</p>
        <p className="text-sm text-[#5B6B7F] mb-3">Our team is here to assist you.</p>
        <Link
          to="/contact"
          className="inline-flex items-center min-h-[44px] px-4 bg-[#0B5FA5] text-white text-sm rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
        >
          Contact us
        </Link>
      </div>
    </main>
  );
}
