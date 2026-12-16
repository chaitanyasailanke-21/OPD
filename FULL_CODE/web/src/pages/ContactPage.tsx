import React, { useState, useEffect } from 'react';
import { submitContactMessage, type ContactTopic } from '../services/contactService';

type Topic = ContactTopic;
const TOPICS: Topic[] = ['General enquiry', 'Grievance', 'Feedback', 'Technical issue'];

interface ContactForm {
  name: string;
  topic: Topic | '';
  message: string;
  consent: boolean;
  honeypot?: string;
}

export function validateContactForm(input: ContactForm): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.name.trim() || input.name.trim().length > 120) {
    errors.name = input.name.trim() ? 'Name must be under 120 characters' : 'Name is required';
  }
  if (!input.topic) errors.topic = 'Select a topic';
  const msg = input.message.trim();
  if (msg.length < 3) errors.message = msg ? 'Message must be at least 3 characters' : 'Message is required';
  if (msg.length > 1000) errors.message = 'Message must be under 1000 characters';
  if (!input.consent) errors.consent = 'Consent is required to send';
  return errors;
}

type PageState = 'idle' | 'pending' | 'success' | 'error';

export function ContactPage() {
  useEffect(() => { document.title = 'Contact — Government Hospital TriageIQ'; }, []);

  const [form, setForm] = useState<ContactForm>({ name: '', topic: '', message: '', consent: false, honeypot: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<PageState>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validateContactForm(form);
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    if (form.honeypot?.trim()) { setErrorMsg('Could not send your message. Please try again.'); setState('error'); return; }

    setState('pending');
    try {
      await submitContactMessage({ name: form.name.trim(), topic: form.topic as Topic, message: form.message.trim(), honeypot: form.honeypot ?? '' });
      setState('success');
    } catch (err) {
      console.error('[ContactPage] submit failed', err);
      setErrorMsg('Could not send your message. Please try again.');
      setState('error');
    }
  }

  if (state === 'success') {
    return (
      <main id="main-content" className="max-w-2xl mx-auto px-4 py-12">
        <div className="border border-green-300 bg-green-50 dark:bg-green-950 dark:border-green-700 rounded-lg p-8 text-center space-y-3">
          <h1 className="text-xl font-semibold text-green-800 dark:text-green-200">Message recorded</h1>
          <p className="text-green-700 dark:text-green-300 text-sm">
            Thank you. A member of staff will review your message. Use this form again for any follow-up.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-semibold text-text dark:text-slate-100 mb-6">Contact the Government Hospital</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-8">
        Use this form to raise a question, grievance, or feedback. No personal contact details are collected —
        staff read messages here but cannot call you back.
        For medical emergencies call <strong>108</strong> or <strong>112</strong>.
      </p>

      {state === 'error' && (
        <div role="alert" className="mb-6 border border-red-300 bg-red-50 dark:bg-red-950 dark:border-red-700 rounded-lg p-4 flex items-start justify-between gap-4">
          <p className="text-red-700 dark:text-red-300 text-sm">{errorMsg}</p>
          <button
            type="button"
            onClick={() => setState('idle')}
            className="text-xs text-red-600 dark:text-red-400 underline shrink-0"
          >
            Try again
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Name */}
        <div>
          <label htmlFor="contact-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Name <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <input
            id="contact-name"
            type="text"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            maxLength={120}
            aria-required="true"
            aria-describedby={errors.name ? 'err-name' : undefined}
            className={`w-full min-h-[44px] border ${errors.name ? 'border-red-400' : 'border-slate-300 dark:border-slate-600'} rounded-lg px-4 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary`}
          />
          {errors.name && <p id="err-name" role="alert" className="text-red-500 text-xs mt-1">{errors.name}</p>}
        </div>

        {/* Topic */}
        <div>
          <label htmlFor="contact-topic" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Topic <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <select
            id="contact-topic"
            value={form.topic}
            onChange={e => setForm(f => ({ ...f, topic: e.target.value as Topic }))}
            aria-required="true"
            aria-describedby={errors.topic ? 'err-topic' : undefined}
            className={`w-full min-h-[44px] border ${errors.topic ? 'border-red-400' : 'border-slate-300 dark:border-slate-600'} rounded-lg px-4 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary`}
          >
            <option value="">Select a topic</option>
            {TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          {errors.topic && <p id="err-topic" role="alert" className="text-red-500 text-xs mt-1">{errors.topic}</p>}
        </div>

        {/* Message */}
        <div>
          <label htmlFor="contact-message" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Message <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <textarea
            id="contact-message"
            value={form.message}
            onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
            rows={5}
            maxLength={1000}
            aria-required="true"
            aria-describedby={errors.message ? 'err-message' : undefined}
            className={`w-full border ${errors.message ? 'border-red-400' : 'border-slate-300 dark:border-slate-600'} rounded-lg px-4 py-3 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary resize-none`}
          />
          <p className="text-xs text-slate-400 mt-0.5 text-right">{form.message.length}/1000</p>
          {errors.message && <p id="err-message" role="alert" className="text-red-500 text-xs mt-1">{errors.message}</p>}
        </div>

        {/* Consent */}
        <div className="flex items-start gap-3">
          <input
            id="contact-consent"
            type="checkbox"
            checked={form.consent}
            onChange={e => setForm(f => ({ ...f, consent: e.target.checked }))}
            aria-required="true"
            aria-describedby={errors.consent ? 'err-consent' : undefined}
            className="mt-1 w-5 h-5 accent-green-800 shrink-0"
          />
          <label htmlFor="contact-consent" className="text-sm text-slate-600 dark:text-slate-400">
            I agree to this message being stored securely and read by hospital staff.
            I understand no reply contact is collected and staff cannot call me back.{' '}
            <span className="text-red-500" aria-hidden="true">*</span>
          </label>
        </div>
        {errors.consent && <p id="err-consent" role="alert" className="text-red-500 text-xs">{errors.consent}</p>}

        {/* TODO(CAPTCHA): add a server-verified challenge if abuse exceeds the database throttle. */}
        <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
          <label htmlFor="contact-website">Leave this field empty</label>
          <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={form.honeypot ?? ''} onChange={e => setForm(f => ({ ...f, honeypot: e.target.value }))} />
        </div>

        <button
          type="submit"
          disabled={state === 'pending'}
          className="w-full min-h-[48px] bg-primary hover:bg-primary/90 disabled:opacity-60 text-white font-semibold rounded-lg px-6 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] focus-visible:ring-offset-2"
        >
          {state === 'pending' ? 'Sending…' : 'Send message'}
        </button>
      </form>
    </main>
  );
}
