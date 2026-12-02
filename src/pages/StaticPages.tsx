/**
 * Static legal / info pages:
 *   TermsPage       → /terms
 *   PrivacyPage     → /privacy
 *   DisclaimerPage  → /disclaimer
 *   EmergencyPage   → /emergency  (used inside EmergencyLayout)
 *   TrackPage       → /track/:code
 */

import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { GH_OFFICIAL_INFO } from '../data/hospitalInfo';

const StaticShell: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="max-w-2xl mx-auto px-4 py-10">
    <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text mb-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
      <ArrowLeft className="w-4 h-4" /> Back
    </Link>
    <h1 className="text-2xl font-bold text-text mb-6">{title}</h1>
    <div className="prose prose-sm dark:prose-invert text-text-muted space-y-4">{children}</div>
  </div>
);

export const TermsPage: React.FC = () => (
  <StaticShell title="Terms of Use">
    <p>This portal is provided for demonstration and research purposes only. Access is restricted to authorised clinical staff of Government Hospital Institute of Medical Sciences &amp; Hospital.</p>
    <p>All data displayed is synthetic and does not represent real patient records, clinical outcomes, or operational data.</p>
    <p>Unauthorised access, modification, or redistribution of information from this system is prohibited.</p>
    <p className="font-medium text-text">By using this system you confirm you are authorised clinical staff and understand that this is a prototype demonstration system.</p>
  </StaticShell>
);

export const PrivacyPage: React.FC = () => (
  <StaticShell title="Privacy Policy">
    <p>This demonstration system does not collect, store, or transmit real personal health information.</p>
    <p>All patient names, medical record numbers, and clinical data visible in this system are entirely fictitious and generated for demonstration purposes.</p>
    <p>Session preferences (theme, tour state) are stored in browser localStorage only and are not transmitted to any server.</p>
    <p>For the privacy policy of the official GH hospital systems, visit <a href={GH_OFFICIAL_INFO.officialWebsite} className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">governmenthospital.example</a>.</p>
  </StaticShell>
);

export const DisclaimerPage: React.FC = () => (
  <StaticShell title="Clinical Disclaimer">
    <p className="font-semibold text-text">Important: This is a prototype demonstration system — not a production clinical tool.</p>
    <ul className="list-disc pl-5 space-y-1">
      <li>All AI-generated triage priorities, risk forecasts, and decision-support outputs are advisory only.</li>
      <li>No clinical action — including admission, discharge, transfer, or medication — may be taken based solely on system suggestions.</li>
      <li>All clinical decisions must be made and confirmed by a qualified, registered healthcare professional.</li>
      <li>All patient data is 100% synthetic and does not represent real individuals.</li>
      <li>This system is not CE marked, FDA cleared, or approved for real patient care use.</li>
    </ul>
    <p>For emergencies, call <a href={`tel:${GH_OFFICIAL_INFO.contacts.emergencyHotline}`} className="text-danger font-bold hover:underline">{GH_OFFICIAL_INFO.contacts.emergencyHotline}</a>.</p>
  </StaticShell>
);

export const TrackPage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  return (
    <div className="max-w-md mx-auto px-4 py-10 text-center space-y-4">
      <h1 className="text-xl font-bold text-text">Queue Status</h1>
      {code ? (
        <>
          <div className="bg-surface border border-border rounded-xl p-6">
            <p className="text-xs text-text-muted mb-1">Tracking token</p>
            <p className="text-3xl font-black font-mono text-text">{code.toUpperCase()}</p>
          </div>
          <p className="text-sm text-text-muted">Please check the Waiting Room Display for real-time status, or ask a staff member at the reception desk.</p>
        </>
      ) : (
        <p className="text-text-muted">No token code provided. Visit the reception desk for assistance.</p>
      )}
      <Link to="/" className="text-sm text-primary hover:underline">← Back to home</Link>
    </div>
  );
};
