import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Eye, Lock, Shield, ShieldCheck } from 'lucide-react';

const TRIAGE_STEPS = [
  {
    title: 'Share your symptoms',
    body: 'Tell us what brought you in through our simple intake form. No medical knowledge needed.',
  },
  {
    title: 'Urgency is assessed',
    body: 'A trained machine-learning model analyzes reported symptoms and available intake details to suggest a triage priority and appropriate department.',
  },
  {
    title: 'A clinician decides',
    body: 'A nurse or doctor reviews the suggestion and makes the final call. The system is advisory only.',
  },
];

const DATA_PROMISES = [
  { Icon: Shield, text: 'Your data is encrypted in transit and at rest.' },
  { Icon: Lock, text: 'We never share your information without your consent.' },
  { Icon: Eye, text: 'You can request deletion of your data at any time.' },
];

const DEPARTMENTS = [
  'Emergency/Casualty', 'General Medicine', 'Paediatrics', 'Obstetrics & Gynaecology',
  'General Surgery', 'Orthopaedics', 'ENT', 'Ophthalmology', 'Dermatology', 'Psychiatry',
  'Dental', 'Cardiology', 'Pulmonology/Chest & TB',
];

export function AboutPage() {
  useEffect(() => { document.title = 'About — Chandrapuri Government Hospital TriageIQ'; }, []);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-8" style={{ fontFamily: 'Lato, sans-serif' }}>
      <section aria-labelledby="about-heading" className="rounded border border-[#D1D5DB] bg-white p-6 dark:border-[#2E3330] dark:bg-[#181B19] md:p-8">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-7">
            <h1 id="about-heading" style={{ fontFamily: 'Poppins, sans-serif' }} className="text-balance text-[28px] font-semibold leading-9 tracking-[-0.25px] text-[#111827] dark:text-[#F3F4F6] md:text-[36px] md:leading-[44px]">
              About Chandrapuri Government Hospital
            </h1>
            <p className="max-w-prose text-base leading-6 text-[#4B5563] dark:text-[#9CA3AF]">
              Chandrapuri Government Hospital provides emergency and outpatient care, supported by tools that help clinical staff coordinate each visit.
            </p>
            <div className="border-t border-[#D1D5DB] pt-3 dark:border-[#2E3330]">
              <h2 className="text-sm font-semibold leading-5 text-[#111827] dark:text-[#F3F4F6]">Our Mission</h2>
              <p className="mt-1 text-sm leading-5 text-[#4B5563] dark:text-[#9CA3AF]">
                Our mission is to support timely, compassionate care. A trained model uses reported symptoms and available intake details to help staff prioritize patients and direct them to the appropriate department. A clinician reviews the recommendation and makes the final decision.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-center rounded bg-white p-2 dark:bg-[#181B19] lg:col-span-5">
            <img
              src="/hospital-arrival-sketch.png"
              alt="Line drawing illustration of Chandrapuri Government Hospital with ambulances outside"
              width="1200"
              height="896"
              className="h-auto w-full max-w-md rounded object-contain"
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="triage-heading" className="flex flex-col gap-3">
        <div>
          <h2 id="triage-heading" style={{ fontFamily: 'Poppins, sans-serif' }} className="text-xl font-semibold leading-7 text-[#111827] dark:text-[#F3F4F6]">How Model-Assisted Triage Works</h2>
          <p className="mt-1 text-sm leading-5 text-[#4B5563] dark:text-[#9CA3AF]">The model provides symptom-based decision support; a clinician verifies the information and determines care priority.</p>
        </div>
        <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
          {TRIAGE_STEPS.map((step, index) => (
            <article key={step.title} className="rounded border border-[#D1D5DB] bg-white p-4 dark:border-[#2E3330] dark:bg-[#181B19]">
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-sm bg-[#DCFCE7] px-2 text-xs font-semibold text-[#14532D] dark:bg-[#14532D] dark:text-[#DCFCE7]">{index + 1}</span>
              <h3 style={{ fontFamily: 'Poppins, sans-serif' }} className="mt-2 text-sm font-semibold leading-5 text-[#111827] dark:text-[#F3F4F6]">{step.title}</h3>
              <p className="mt-1 text-sm leading-5 text-[#4B5563] dark:text-[#9CA3AF]">{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="departments-heading" className="rounded border border-[#D1D5DB] bg-white p-5 dark:border-[#2E3330] dark:bg-[#181B19]">
        <h2 id="departments-heading" style={{ fontFamily: 'Poppins, sans-serif' }} className="text-xl font-semibold leading-7 text-[#111827] dark:text-[#F3F4F6]">Hospital Departments</h2>
        <p className="mt-1 text-sm leading-5 text-[#4B5563] dark:text-[#9CA3AF]">Care teams across these departments coordinate patient assessment and treatment.</p>
        <ul className="mt-3 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3" aria-label="Hospital departments">
          {DEPARTMENTS.map(department => (
            <li key={department} className="border-b border-[#D1D5DB] py-3 text-sm text-[#111827] dark:border-[#2E3330] dark:text-[#F3F4F6]">{department}</li>
          ))}
        </ul>
      </section>

      <aside className="flex items-center gap-2 rounded border border-[#D1D5DB] bg-white px-4 py-3 text-sm leading-5 text-[#111827] dark:border-[#2E3330] dark:bg-[#181B19] dark:text-[#F3F4F6]" aria-label="Clinical decision disclaimer">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#14532D] dark:text-[#4ADE80]" aria-hidden="true" />
        <p>A clinician decides. The system does not diagnose or treat.</p>
      </aside>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section aria-labelledby="data-heading" className="rounded border border-[#D1D5DB] bg-white p-5 dark:border-[#2E3330] dark:bg-[#181B19]">
          <h2 id="data-heading" style={{ fontFamily: 'Poppins, sans-serif' }} className="text-base font-semibold leading-6 text-[#111827] dark:text-[#F3F4F6]">Your Data is Safe</h2>
          <ul className="mt-3 space-y-3">
            {DATA_PROMISES.map(({ Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm leading-5 text-[#111827] dark:text-[#F3F4F6]">
                <Icon className="h-4 w-4 shrink-0 text-[#14532D] dark:text-[#4ADE80]" aria-hidden="true" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-[#D1D5DB] pt-3 dark:border-[#2E3330]">
            <Link to="/privacy" className="inline-flex items-center gap-1 text-sm font-medium text-[#14532D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] dark:text-[#4ADE80] dark:focus-visible:ring-[#4ADE80]">
              Read our Privacy Policy <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section aria-labelledby="journey-heading" className="rounded border border-[#D1D5DB] bg-white p-5 dark:border-[#2E3330] dark:bg-[#181B19]">
          <h2 id="journey-heading" style={{ fontFamily: 'Poppins, sans-serif' }} className="text-base font-semibold leading-6 text-[#111827] dark:text-[#F3F4F6]">Our Journey</h2>
          <div className="mt-3 flex items-start gap-3 border-b border-[#D1D5DB] pb-3 dark:border-[#2E3330]">
            <div>
              <h3 className="text-sm font-semibold leading-5 text-[#111827] dark:text-[#F3F4F6]">Hospital information</h3>
              <p className="text-sm leading-5 text-[#4B5563] dark:text-[#9CA3AF]">This prototype does not publish unverified hospital history.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
