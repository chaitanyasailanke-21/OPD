import React, { useEffect } from 'react';
import { LegalLayout, LegalSectionBlock } from '../../components/common/LegalLayout';
export function DisclaimerPage() {
  useEffect(() => { document.title = 'Medical Disclaimer — Arundhathi Hospital'; }, []);
  const sections = [{id:'not-advice',label:'Not Medical Advice'},{id:'decision-support',label:'Decision Support Only'},{id:'emergency',label:'Emergencies'},{id:'accuracy',label:'Accuracy'},{id:'relationship',label:'No Clinical Relationship'},{id:'reliance',label:'Reliance'}];
  return (
    <LegalLayout title="Medical Disclaimer" version="1.0" lastUpdated="[To be confirmed]" sections={sections}>
      <LegalSectionBlock id="not-advice" title="Not Medical Advice"><p>The information and tools on this platform do not constitute medical advice, diagnosis, or treatment. Always consult a qualified healthcare professional.</p></LegalSectionBlock>
      <LegalSectionBlock id="decision-support" title="Decision Support Only"><p>All triage assessments and clinical tools are decision support aids. All clinical decisions are made by qualified hospital staff.</p></LegalSectionBlock>
      <LegalSectionBlock id="emergency" title="Emergencies"><p><strong>In a life-threatening emergency, call 108 (ambulance) or 112 (emergency services) immediately.</strong></p></LegalSectionBlock>
      <LegalSectionBlock id="accuracy" title="Accuracy"><p>We strive for accuracy but make no guarantees. Medical knowledge evolves; always verify with current clinical guidelines.</p></LegalSectionBlock>
      <LegalSectionBlock id="relationship" title="No Clinical Relationship"><p>Use of this platform does not create a doctor–patient relationship between you and Arundhathi Hospital.</p></LegalSectionBlock>
      <LegalSectionBlock id="reliance" title="Reliance"><p>Reliance on information from this platform is at your own risk.</p></LegalSectionBlock>
    </LegalLayout>
  );
}
