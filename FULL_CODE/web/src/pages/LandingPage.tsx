import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight } from 'lucide-react';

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
  { label: 'Waiting display', to: '/display' },
  { label: 'Staff login', to: '/staff/login' },
];

export const LandingPage: React.FC = () => (
  <>
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <section aria-labelledby="hero-heading" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="grid items-center gap-6 p-5 sm:p-8 lg:grid-cols-12 lg:gap-8 lg:p-10">
          <div className="space-y-5 lg:col-span-7">
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-green-900 dark:text-green-300">Chandrapuri District Hospital</p>
            <h1 id="hero-heading" className="max-w-2xl text-balance text-3xl font-bold leading-tight text-slate-950 dark:text-white sm:text-4xl lg:text-[42px]">
              Let the hospital know you are on the way
            </h1>
            <p className="max-w-prose text-base leading-7 text-slate-700 dark:text-slate-200">
              Share a few arrival details so the care team can prepare to receive you. A clinician will assess you when you arrive.
            </p>
            <div className="space-y-3 pt-1">
              <Link
                to="/arriving"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#B42318] px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-[#912018] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
              >
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
                I’m on my way — Emergency
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Life-threatening emergency: call <strong className="font-bold text-slate-950 dark:text-white">108</strong> or <strong className="font-bold text-slate-950 dark:text-white">112</strong> first.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center lg:col-span-5">
            <img
              src="/hospital-arrival-illustration.png"
              alt="Illustration of a hospital and ambulances"
              width="1200"
              height="900"
              fetchPriority="high"
              className="h-auto w-full max-w-lg rounded-lg object-contain"
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="services-heading" className="mt-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:p-8">
        <div className="mb-4">
          <h2 id="services-heading" className="text-xl font-bold text-slate-950 dark:text-white sm:text-2xl">Coordinated OPD and Emergency Services</h2>
          <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-200">Hospital departments supported by the triage and care coordination team.</p>
        </div>
        <ul className="grid grid-cols-1 gap-x-8 md:grid-cols-2" aria-label="Hospital departments">
          {DEPARTMENTS.map(department => (
            <li key={department} className="border-b border-slate-200 py-3 text-sm text-slate-800 dark:border-slate-700 dark:text-slate-100">{department}</li>
          ))}
        </ul>
      </section>
    </div>

    <footer className="mt-auto border-t border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <p className="text-sm text-slate-600 dark:text-slate-300">© {new Date().getFullYear()} Chandrapuri District Hospital · Decision support only. A clinician decides.</p>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-4 gap-y-2">
          {FOOTER_LINKS.map(link => (
            <Link key={link.to} to={link.to} className="min-h-8 text-sm text-green-900 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-800 dark:text-green-300 dark:focus-visible:ring-green-300">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  </>
);
