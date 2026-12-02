import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export function ContactPage() {
  useEffect(() => { document.title = 'Contact Us — Government Hospital'; }, []);
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '', consent: false });
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.email.trim() || !/\S+@\S+\.\S+/.test(form.email)) e.email = 'Valid email is required';
    if (!form.message.trim()) e.message = 'Message is required';
    if (!form.consent) e.consent = 'Please give consent to be contacted';
    return e;
  }

  function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length === 0) setSubmitted(true);
  }

  const fields: { id: keyof typeof form; label: string; type: string; required: boolean }[] = [
    { id: 'name', label: 'Name', type: 'text', required: true },
    { id: 'email', label: 'Email', type: 'email', required: true },
    { id: 'phone', label: 'Phone', type: 'tel', required: false },
  ];

  return (
    <main id="main-content" className="max-w-4xl mx-auto px-4 py-10 space-y-10">
      <h1 className="text-[28px] font-semibold text-[#12263F]">Contact Us</h1>
      <div className="grid md:grid-cols-2 gap-10">
        {/* Contact information */}
        <div className="space-y-5">
          <div>
            <h2 className="text-[20px] font-semibold text-[#12263F] mb-2">Address</h2>
            <p className="text-[#12263F]">
              Government Hospital<br />
              Dundigal, Medchal-Malkajgiri District<br />
              Telangana — 500043
            </p>
            <p className="text-sm text-[#5B6B7F] mt-1">[Exact address to be confirmed by hospital]</p>
          </div>
          <div>
            <p className="font-medium text-[#12263F]">Phone</p>
            <p className="text-[#5B6B7F] text-sm">[To be confirmed by hospital]</p>
          </div>
          <div>
            <p className="font-medium text-[#12263F]">Email</p>
            <p className="text-[#5B6B7F] text-sm">info@governmenthospital.example</p>
          </div>
          <div>
            <p className="font-medium text-[#12263F]">Opening hours</p>
            <p className="text-[#5B6B7F] text-sm">
              Emergency: 24/7<br />
              OPD: Mon–Sat 9 AM–5 PM [To be confirmed]
            </p>
          </div>
          <iframe
            title="Hospital location on map"
            src="https://www.openstreetmap.org/export/embed.html?bbox=78.350%2C17.540%2C78.390%2C17.570&layer=mapnik&marker=17.5544%2C78.3706"
            width="100%"
            height="250"
            style={{ border: 0, borderRadius: '8px' }}
            loading="lazy"
          />
          <p className="text-xs text-[#5B6B7F]">
            Map: ©{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              className="underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              OpenStreetMap
            </a>{' '}
            contributors
          </p>
        </div>

        {/* Contact form */}
        <div>
          {submitted ? (
            <div className="border border-green-300 bg-green-50 rounded-lg p-6">
              <h2 className="font-semibold text-green-800 mb-1">Message sent</h2>
              <p className="text-green-700 text-sm">Thank you. We will respond within 2 business days.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <h2 className="text-[20px] font-semibold text-[#12263F] mb-2">Send a message</h2>
              {fields.map(({ id, label, type, required }) => (
                <div key={id}>
                  <label htmlFor={`contact-${id}`} className="block text-sm font-medium text-[#12263F] mb-1">
                    {label}
                    {required && <span className="text-red-500 ml-0.5">*</span>}
                  </label>
                  <input
                    id={`contact-${id}`}
                    type={type}
                    value={form[id] as string}
                    onChange={e => setForm(f => ({ ...f, [id]: e.target.value }))}
                    className={`w-full min-h-[44px] border ${errors[id] ? 'border-red-400' : 'border-[#CBD5E1]'} rounded-lg px-4 text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]`}
                    aria-required={required}
                  />
                  {errors[id] && <p className="text-red-500 text-xs mt-1">{errors[id]}</p>}
                </div>
              ))}

              <div>
                <label htmlFor="contact-message" className="block text-sm font-medium text-[#12263F] mb-1">
                  Message <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="contact-message"
                  value={form.message}
                  onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                  rows={4}
                  className={`w-full border ${errors.message ? 'border-red-400' : 'border-[#CBD5E1]'} rounded-lg px-4 py-3 text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5] resize-none`}
                  aria-required="true"
                />
                {errors.message && <p className="text-red-500 text-xs mt-1">{errors.message}</p>}
              </div>

              <div>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.consent}
                    onChange={e => setForm(f => ({ ...f, consent: e.target.checked }))}
                    className="mt-1 w-4 h-4"
                  />
                  <span className="text-sm text-[#12263F]">
                    I consent to being contacted about my query
                  </span>
                </label>
                {errors.consent && <p className="text-red-500 text-xs mt-1">{errors.consent}</p>}
              </div>

              <button
                type="submit"
                className="min-h-[44px] px-6 bg-[#0B5FA5] text-white rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] font-medium text-sm"
              >
                Send message
              </button>
              <p className="text-xs text-[#5B6B7F]">
                <Link to="/grievance" className="text-[#0B5FA5] hover:underline">
                  Have a complaint? Use our grievance redressal system →
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
