import React from 'react';
import { Link } from 'react-router-dom';
import { PersonStanding } from 'lucide-react';

const DEPARTMENTS = [
  'Emergency/Casualty', 'General Medicine', 'Paediatrics', 'Obstetrics & Gynaecology',
  'General Surgery', 'Orthopaedics', 'ENT', 'Ophthalmology', 'Dermatology', 'Psychiatry',
  'Dental', 'Cardiology', 'Pulmonology/Chest & TB',
];

const FOOTER_LINKS = [
  { label: 'About', to: '/about' },
  { label: 'FAQs', to: '/faqs' },
  { label: 'Contact', to: '/contact' },
  { label: 'Terms', to: '/terms' },
  { label: 'Privacy', to: '/privacy' },
  { label: 'Disclaimer', to: '/disclaimer' },
  { label: 'Waiting Display', to: '/display' },
];

const steps = [
  {
    label: 'Step 1',
    title: 'Share arrival details',
    body: 'Enter patient age, sex, emergency type, symptoms, and travel mode. Pre-arrival details are self-reported and unverified, and help our care team prepare for you.',
  },
  {
    label: 'Step 2',
    title: 'Receive a case code',
    body: 'Get a temporary case code and provisional status. The OPD triage desk sees your unverified notice immediately.',
  },
  {
    label: 'Step 3',
    title: 'Report to triage on arrival',
    body: 'Give your case code at the OPD desk. Staff measure vitals and assign your official clinical priority.',
  },
];

export const LandingPage: React.FC = () => (
  <>
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-6 py-8" style={{ fontFamily: 'Lato, sans-serif' }}>
      <section aria-labelledby="hero-heading" className="rounded-lg border border-[#D1D5DB] bg-white p-6 dark:border-[#2E3330] dark:bg-[#181B19] md:p-8">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-7">
            <h1 id="hero-heading" style={{ fontFamily: 'Poppins, sans-serif' }} className="text-balance text-[28px] font-semibold leading-9 tracking-[-0.25px] text-[#111827] dark:text-[#F3F4F6] md:text-[36px] md:leading-[44px]">
              Let the hospital know you are on the way
            </h1>
            <p className="max-w-prose text-pretty text-base leading-6 text-[#4B5563] dark:text-[#9CA3AF]">
              Share a few arrival details so our care team at Chandrapuri Government Hospital can prepare to receive you. A clinician will assess you as soon as you arrive.
            </p>
            <div className="flex flex-col items-start gap-2.5 pt-2">
              <Link
                to="/arriving"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded bg-[#B91C1C] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#991B1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C] focus-visible:ring-offset-2 dark:bg-[#F87171] dark:text-[#450A0A] dark:hover:bg-[#EF4444]"
              >
                <PersonStanding className="h-5 w-5" aria-hidden="true" />
                <span>I’m on my way — Emergency</span>
              </Link>
              <p className="text-sm leading-5 text-[#4B5563] dark:text-[#9CA3AF]">
                Life-threatening emergency: call <strong className="font-semibold text-[#111827] dark:text-[#F3F4F6]">108</strong> or <strong className="font-semibold text-[#111827] dark:text-[#F3F4F6]">112</strong> first.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center rounded bg-white p-2 dark:bg-[#181B19] lg:col-span-5">
            <img
              src="/hospital-arrival-sketch.png"
              alt="Line drawing illustration of Chandrapuri Government Hospital with ambulances outside"
              width="1200"
              height="896"
              fetchPriority="high"
              className="h-auto w-full max-w-md rounded object-contain"
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="steps-heading" className="flex flex-col gap-4">
        <h2 id="steps-heading" style={{ fontFamily: 'Poppins, sans-serif' }} className="text-xl font-semibold leading-7 text-[#111827] dark:text-[#F3F4F6]">
          How pre-arrival coordination works
        </h2>
        <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
          {steps.map(step => (
            <article key={step.label} className="flex h-full flex-col gap-2 rounded border border-[#D1D5DB] bg-white p-5 dark:border-[#2E3330] dark:bg-[#181B19]">
              <span className="text-xs font-semibold leading-4 text-[#14532D] dark:text-[#4ADE80]">{step.label}</span>
              <h3 style={{ fontFamily: 'Poppins, sans-serif' }} className="text-base font-semibold leading-6 text-[#111827] dark:text-[#F3F4F6]">{step.title}</h3>
              <p className="text-sm leading-5 text-[#4B5563] dark:text-[#9CA3AF]">{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="services-heading" className="rounded border border-[#D1D5DB] bg-white p-6 dark:border-[#2E3330] dark:bg-[#181B19]">
        <div className="flex flex-col gap-3">
          <div>
            <h2 id="services-heading" style={{ fontFamily: 'Poppins, sans-serif' }} className="text-xl font-semibold leading-7 text-[#111827] dark:text-[#F3F4F6]">
              Coordinated OPD &amp; Emergency Services
            </h2>
            <p className="mt-1 text-sm leading-5 text-[#4B5563] dark:text-[#9CA3AF]">
              Departments supported by TriageIQ priority routing and bed coordination:
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-x-8 md:grid-cols-2" aria-label="Hospital departments">
            {DEPARTMENTS.map(department => (
              <li key={department} className="border-b border-[#D1D5DB] py-3 text-sm leading-5 text-[#111827] dark:border-[#2E3330] dark:text-[#F3F4F6]">
                {department}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>

    <footer className="mt-auto border-t border-[#D1D5DB] bg-white dark:border-[#2E3330] dark:bg-[#181B19]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6">
        <p className="text-xs leading-4 text-[#4B5563] dark:text-[#9CA3AF]">
          Chandrapuri Government Hospital TriageIQ · Decision support only. A clinician decides.
        </p>
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {FOOTER_LINKS.map(link => (
            <Link key={link.to} to={link.to} className="text-xs leading-4 text-[#14532D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] dark:text-[#4ADE80] dark:focus-visible:ring-[#4ADE80]">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  </>
);
