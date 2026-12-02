import React, { useEffect } from 'react';
import { LegalLayout, LegalSectionBlock } from '../../components/common/LegalLayout';
export function TermsPage() {
  useEffect(() => { document.title = 'Terms of Use — Arundhathi Hospital'; }, []);
  const sections = [{id:'acceptance',label:'Acceptance'},{id:'accounts',label:'User Accounts'},{id:'permitted',label:'Permitted Uses'},{id:'prohibited',label:'Prohibited Uses'},{id:'ip',label:'Intellectual Property'},{id:'liability',label:'Limitation of Liability'},{id:'law',label:'Governing Law'},{id:'changes',label:'Changes'}];
  return (
    <LegalLayout title="Terms of Use" version="1.0" lastUpdated="[To be confirmed]" sections={sections}>
      <LegalSectionBlock id="acceptance" title="Acceptance"><p>By accessing or using this service, you agree to these terms. If you do not agree, please do not use the service.</p></LegalSectionBlock>
      <LegalSectionBlock id="accounts" title="User Accounts"><p>You are responsible for maintaining the confidentiality of your account credentials. Notify us immediately of any unauthorised use.</p></LegalSectionBlock>
      <LegalSectionBlock id="permitted" title="Permitted Uses"><p>This service may be used for personal health management and clinical decision support within Arundhathi Hospital.</p></LegalSectionBlock>
      <LegalSectionBlock id="prohibited" title="Prohibited Uses"><p>You must not misuse this service, attempt to access data you are not authorised to view, or use it in any way that could harm others.</p></LegalSectionBlock>
      <LegalSectionBlock id="ip" title="Intellectual Property"><p>All content and software is the property of Arundhathi Institute of Medical Sciences. [Placeholder — to be confirmed by legal counsel.]</p></LegalSectionBlock>
      <LegalSectionBlock id="liability" title="Limitation of Liability"><p>This service is provided for decision support only. We are not liable for clinical decisions made in reliance on this tool. A qualified clinician must make all medical decisions.</p></LegalSectionBlock>
      <LegalSectionBlock id="law" title="Governing Law"><p>These terms are governed by the laws of India. [Jurisdiction placeholder — to be confirmed.]</p></LegalSectionBlock>
      <LegalSectionBlock id="changes" title="Changes to Terms"><p>We may update these terms. Continued use of the service after changes constitutes acceptance of the revised terms.</p></LegalSectionBlock>
    </LegalLayout>
  );
}
