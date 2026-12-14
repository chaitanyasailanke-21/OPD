import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Lock, Eye, ChevronRight } from 'lucide-react';
export function AboutPage() {
  useEffect(() => { document.title = 'About — Chandrapuri District Hospital'; }, []);
  return (
    <main id="main-content" className="max-w-4xl mx-auto px-4 py-10 space-y-14">
      <section>
        <h1 className="text-[28px] font-semibold text-slate-950 dark:text-white mb-2">About Chandrapuri District Hospital</h1>
        <p className="text-slate-700 dark:text-slate-200 text-lg leading-relaxed max-w-2xl">Chandrapuri District Hospital provides emergency and outpatient care, supported by tools that help clinical staff coordinate each visit.</p>
      </section>
      <section>
        <h2 className="text-[20px] font-semibold text-[#202720] mb-3">Our Mission</h2>
        <p className="text-[#202720] leading-relaxed max-w-2xl">Our mission is to provide timely, compassionate care by using smart triage to identify the most urgent cases first. Every patient receives attention proportionate to their clinical need, not their arrival order.</p>
      </section>
      <section>
        <h2 className="text-[20px] font-semibold text-[#202720] mb-4">How Smart Triage Works</h2>
        <ol className="space-y-4 max-w-2xl">
          {[{n:1,title:'Share your symptoms',body:'Tell us what brought you in through our simple intake form. No medical knowledge needed.'},{n:2,title:'Urgency is assessed',body:'Our system suggests a priority level based on your answers, symptoms, and vital signs.'},{n:3,title:'A clinician decides',body:'A nurse or doctor reviews the suggestion and makes the final call. The system is advisory only.'}].map(({n,title,body})=>(
            <li key={n} className="flex gap-4 items-start">
              <span className="flex-shrink-0 w-8 h-8 rounded-full bg-[#14532D] text-white flex items-center justify-center text-sm font-semibold">{n}</span>
              <div><p className="font-semibold text-[#202720]">{title}</p><p className="text-[#5B6B7F] text-sm mt-0.5">{body}</p></div>
            </li>
          ))}
        </ol>
        <div className="mt-5 max-w-2xl border border-[#CBD5E1] rounded-lg p-4 bg-[#F7F9FC]">
          <p className="text-sm text-[#202720]"><strong>Decision support only. A clinician decides.</strong> The system does not diagnose or treat.</p>
        </div>
      </section>
      <section>
        <h2 className="text-[20px] font-semibold text-[#202720] mb-4">Your Data is Safe</h2>
        <ul className="space-y-3 max-w-2xl">
          {[{Icon:Shield,text:'Your data is encrypted in transit and at rest.'},{Icon:Lock,text:'We never share your information without your consent.'},{Icon:Eye,text:'You can request deletion of your data at any time.'}].map(({Icon,text})=>(
            <li key={text} className="flex gap-3 items-center text-[#202720]"><Icon className="w-5 h-5 text-[#14532D] flex-shrink-0" aria-hidden="true" /><span>{text}</span></li>
          ))}
        </ul>
        <Link to="/privacy" className="mt-4 inline-flex items-center gap-1 text-[#14532D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded text-sm">Read our Privacy Policy <ChevronRight className="w-4 h-4" aria-hidden="true" /></Link>
      </section>
      <section>
        <h2 className="text-[20px] font-semibold text-[#202720] mb-4">Our Journey</h2>
        <ol className="space-y-4 max-w-2xl border-l-2 border-[#CBD5E1] pl-6">
          {[{year:'2020',title:'Hospital founded',desc:'Government Hospital established as a public teaching hospital. (DEMO DATE)'},{year:'2023',title:'Smart Triage pilot launched',desc:'500 patients assessed in the first month of the pilot programme. (DEMO DATE)'},{year:'2025',title:'Full system live',desc:'All departments connected to the TriageIQ platform. (DEMO DATE)'}].map(({year,title,desc})=>(
            <li key={year} className="relative"><span className="absolute -left-[31px] top-1 w-4 h-4 rounded-full bg-[#14532D] border-2 border-white" aria-hidden="true" /><p className="text-xs font-semibold text-[#14532D] uppercase tracking-wide">{year}</p><p className="font-semibold text-[#202720]">{title}</p><p className="text-sm text-[#5B6B7F]">{desc}</p></li>
          ))}
        </ol>
      </section>
      <footer className="border-t border-[#CBD5E1] pt-6"><p className="text-sm text-[#5B6B7F]">Decision support only. A clinician decides.</p></footer>
    </main>
  );
}
