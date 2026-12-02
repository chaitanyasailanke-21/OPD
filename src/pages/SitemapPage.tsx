import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';

interface SitemapLink {
  to: string;
  label: string;
  desc?: string;
}

interface SitemapSection {
  title: string;
  links: SitemapLink[];
}

export function SitemapPage() {
  useEffect(() => { document.title = 'Sitemap — Government Hospital'; }, []);

  const sections: SitemapSection[] = [
    {
      title: 'Public Pages',
      links: [
        { to: '/', label: 'Home', desc: 'Hospital homepage' },
        { to: '/about', label: 'About Us', desc: 'Our mission and how smart triage works' },
        { to: '/departments', label: 'Departments', desc: 'Medical departments and services' },
        { to: '/doctors', label: 'Find a Doctor', desc: 'Search our doctor directory' },
        { to: '/contact', label: 'Contact', desc: 'Get in touch' },
        { to: '/faqs', label: 'FAQs', desc: 'Frequently asked questions' },
      ],
    },
    {
      title: 'App (requires login)',
      links: [
        { to: '/app/appointments', label: 'Appointments', desc: 'Book and manage appointments' },
        { to: '/emergency', label: 'Emergency', desc: 'Request an ambulance' },
        { to: '/app/medicines', label: 'My Medicines', desc: 'Track medicine adherence' },
        { to: '/app/careplan', label: 'Care Plan', desc: 'View your care plan' },
        { to: '/app/medsafety', label: 'Medicine Safety', desc: 'Check medicine interactions' },
        { to: '/staff', label: 'Staff Portal', desc: 'Clinical staff workspace' },
      ],
    },
    {
      title: 'Legal & Policies',
      links: [
        { to: '/terms', label: 'Terms of Use' },
        { to: '/privacy', label: 'Privacy Policy' },
        { to: '/disclaimer', label: 'Medical Disclaimer' },
        { to: '/cookies', label: 'Cookie Policy' },
        { to: '/accessibility', label: 'Accessibility Statement' },
        { to: '/grievance', label: 'Grievance Redressal' },
        { to: '/patient-rights', label: 'Patient Rights' },
      ],
    },
  ];

  return (
    <main id="main-content" className="max-w-3xl mx-auto px-4 py-10 space-y-10">
      <h1 className="text-[28px] font-semibold text-[#12263F]">Sitemap</h1>
      {sections.map(sec => (
        <section key={sec.title}>
          <h2 className="text-[20px] font-semibold text-[#12263F] mb-4">{sec.title}</h2>
          <ul className="space-y-2">
            {sec.links.map(link => (
              <li key={link.to} className="flex items-baseline gap-2">
                <Link
                  to={link.to}
                  className="text-[#0B5FA5] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] rounded"
                >
                  {link.label}
                </Link>
                {link.desc && (
                  <span className="text-sm text-[#5B6B7F]">— {link.desc}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
