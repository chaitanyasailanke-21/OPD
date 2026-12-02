import React, { useEffect } from 'react';
import { LegalLayout, LegalSectionBlock } from '../../components/common/LegalLayout';
export function AccessibilityPage() {
  useEffect(() => { document.title = 'Accessibility Statement — Arundhathi Hospital'; }, []);
  return (
    <LegalLayout title="Accessibility Statement" version="1.0" lastUpdated="[To be confirmed]" sections={[{id:'commitment',label:'Commitment'},{id:'features',label:'Features'},{id:'limitations',label:'Known Limitations'},{id:'feedback',label:'Feedback'}]}>
      <LegalSectionBlock id="commitment" title="Our Commitment"><p>We are committed to making this platform accessible to all users. Our target is WCAG 2.1 Level AA conformance.</p></LegalSectionBlock>
      <LegalSectionBlock id="features" title="Accessibility Features"><ul className="list-disc pl-5 space-y-1"><li>Keyboard navigation throughout</li><li>Skip-to-content link on all pages</li><li>Visible focus indicators on all interactive elements</li><li>Colour contrast ratio of at least 4.5:1</li><li>Touch targets of at least 44 × 44 px</li><li>Dark mode support</li><li>Respects prefers-reduced-motion</li><li>Labels on all form inputs</li></ul></LegalSectionBlock>
      <LegalSectionBlock id="limitations" title="Known Limitations"><p>Some complex interactive components have not yet undergone full assistive technology testing. We are working to address these.</p></LegalSectionBlock>
      <LegalSectionBlock id="feedback" title="Feedback"><p>If you encounter accessibility barriers, contact us at <span className="font-medium">[Accessibility contact — to be confirmed]</span>. We aim to respond within 5 working days.</p></LegalSectionBlock>
    </LegalLayout>
  );
}
