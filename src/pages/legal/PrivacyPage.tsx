import React, { useEffect } from 'react';
import { LegalLayout, LegalSectionBlock } from '../../components/common/LegalLayout';
export function PrivacyPage() {
  useEffect(() => { document.title = 'Privacy Policy — Government Hospital'; }, []);
  const sections = [{id:'collect',label:'Data We Collect'},{id:'use',label:'How We Use It'},{id:'sharing',label:'Data Sharing'},{id:'security',label:'Security'},{id:'rights',label:'Your Rights'},{id:'cookies',label:'Cookies'},{id:'contact',label:'Contact'}];
  return (
    <LegalLayout title="Privacy Policy" version="1.0" lastUpdated="[To be confirmed]" sections={sections}>
      <LegalSectionBlock id="collect" title="Data We Collect"><p>We collect account information (name, email, phone), health information you provide, and usage data.</p></LegalSectionBlock>
      <LegalSectionBlock id="use" title="How We Use It"><p>Your data is used to provide clinical decision support, improve service quality, and comply with legal obligations. It is not used for advertising.</p></LegalSectionBlock>
      <LegalSectionBlock id="sharing" title="Data Sharing"><p>We do not sell your data. We share it only with hospital staff treating you and when legally required.</p></LegalSectionBlock>
      <LegalSectionBlock id="security" title="Security"><p>Your data is encrypted in transit (TLS) and at rest. Access is strictly controlled and logged.</p></LegalSectionBlock>
      <LegalSectionBlock id="rights" title="Your Rights"><p>You have the right to access, correct, or request deletion of your personal data. Contact us to exercise these rights.</p></LegalSectionBlock>
      <LegalSectionBlock id="cookies" title="Cookies"><p>We use essential cookies for authentication and security. You can manage optional cookies through our cookie settings.</p></LegalSectionBlock>
      <LegalSectionBlock id="contact" title="Contact"><p>Email: <span className="font-medium">[Privacy contact — to be confirmed]</span><br />Address: Government Hospital, Dundigal, Telangana — 500043</p></LegalSectionBlock>
    </LegalLayout>
  );
}
