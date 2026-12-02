import React, { useEffect } from 'react';
import { LegalLayout, LegalSectionBlock } from '../../components/common/LegalLayout';
export function CookiePolicyPage() {
  useEffect(() => { document.title = 'Cookie Policy — Arundhathi Hospital'; }, []);
  return (
    <LegalLayout title="Cookie Policy" version="1.0" lastUpdated="[To be confirmed]" sections={[{id:'what',label:'What Are Cookies'},{id:'types',label:'Cookies We Use'},{id:'control',label:'How to Control'}]}>
      <LegalSectionBlock id="what" title="What Are Cookies"><p>Cookies are small text files stored on your device when you visit a website. They help the site remember your preferences.</p></LegalSectionBlock>
      <LegalSectionBlock id="types" title="Cookies We Use"><p><strong>Essential:</strong> Authentication and security. These cannot be disabled.</p><p><strong>Functional:</strong> Language preference, theme setting.</p><p><strong>Analytics:</strong> Anonymised usage statistics to improve the service.</p></LegalSectionBlock>
      <LegalSectionBlock id="control" title="How to Control Cookies"><p>You can manage your cookie preferences through our cookie settings panel or through your browser settings.</p></LegalSectionBlock>
    </LegalLayout>
  );
}
