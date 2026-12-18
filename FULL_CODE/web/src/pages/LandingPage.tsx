import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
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
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-section px-6 py-section" style={{ fontFamily: 'Lato, sans-serif' }}>
      <section aria-labelledby="hero-heading" className="bg-surface dark:bg-surface border border-border dark:border-border rounded-lg p-6 md:p-8">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-7">
            <h1 id="hero-heading" style={{ fontFamily: 'Poppins, sans-serif' }} className="text-balance text-display-lg text-text dark:text-text md:text-[36px] md:leading-[44px]">
              Let the hospital know you are on the way
            </h1>
            <p className="max-w-prose text-pretty text-body-lg text-text-muted dark:text-text-muted">
              Share a few arrival details so our care team at Chandrapuri Government Hospital can prepare to receive you. A clinician will assess you as soon as you arrive.
            </p>
            <div className="flex flex-col items-start gap-2.5 pt-2">
              <Button
                asChild
                variant="danger"
                size="lg"
                className="flex items-center justify-center gap-2 px-5 py-3"
              >
                <Link to="/arriving">
                  <PersonStanding className="w-5 h-5" aria-hidden="true" />
                  <span>I&rsquo;m on my way &mdash; Emergency</span>
                </Link>
              </Button>
              <p className="text-body-md text-text-muted dark:text-text-muted">
                Life-threatening emergency: call <strong className="font-semibold text-text dark:text-text">108</strong> or <strong className="font-semibold text-text dark:text-text">112</strong> first.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center rounded bg-surface p-2 dark:bg-surface lg:col-span-5">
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

      <section aria-labelledby="steps-heading" className="flex flex-col gap-gutter-lg">
        <h2 id="steps-heading" style={{ fontFamily: 'Poppins, sans-serif' }} className="text-headline-md text-text dark:text-text">
          How pre-arrival coordination works
        </h2>
        <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-3">
          {steps.map(step => (
            <article key={step.label} className="flex h-full flex-col gap-gutter-sm rounded border border-border bg-surface p-5 dark:border-border dark:bg-surface">
              <span className="font-label text-label-md text-primary dark:text-primary">{step.label}</span>
              <h3 style={{ fontFamily: 'Poppins, sans-serif' }} className="text-headline-sm text-text dark:text-text">{step.title}</h3>
              <p className="text-body-md text-text-muted dark:text-text-muted">{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="services-heading" className="bg-surface dark:bg-surface border border-border dark:border-border rounded p-6">
        <div className="flex flex-col gap-gutter-md">
          <div>
            <h2 id="services-heading" style={{ fontFamily: 'Poppins, sans-serif' }} className="text-headline-md text-text dark:text-text">
              Coordinated OPD &amp; Emergency Services
            </h2>
            <p className="mt-1 text-body-md text-text-muted dark:text-text-muted">
              Departments supported by TriageIQ priority routing and bed coordination:
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-x-8 md:grid-cols-2" aria-label="Hospital departments">
            {DEPARTMENTS.map(department => (
              <li key={department} className="py-3 border-b border-border dark:border-border text-body-md text-text dark:text-text">
                {department}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>

    <footer className="mt-auto border-t border-border dark:border-border bg-surface dark:bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6">
        <p className="font-label text-label-sm text-text-muted dark:text-text-muted">
          Chandrapuri Government Hospital TriageIQ &bull; Decision support only. A clinician decides.
        </p>
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4">
          {FOOTER_LINKS.map(link => (
            <Link key={link.to} to={link.to} className="font-label text-label-sm text-primary dark:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:focus-visible:ring-primary">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  </>
);
