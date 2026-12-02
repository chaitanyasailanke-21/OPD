import React, { useEffect } from 'react';
import { LegalLayout, LegalSectionBlock } from '../../components/common/LegalLayout';
export function PatientRightsPage() {
  useEffect(() => { document.title = 'Patient Rights — Government Hospital'; }, []);
  return (
    <LegalLayout title="Patient Rights and Responsibilities" version="1.0" lastUpdated="[To be confirmed]" sections={[{id:'rights',label:'Your Rights'},{id:'responsibilities',label:'Your Responsibilities'}]}>
      <LegalSectionBlock id="rights" title="Your Rights as a Patient"><ul className="list-disc pl-5 space-y-1"><li>Right to respectful, dignified care</li><li>Right to privacy and confidentiality</li><li>Right to clear information about your condition and treatment</li><li>Right to give or withhold informed consent</li><li>Right to refuse treatment</li><li>Right to access your medical records</li><li>Right to raise a complaint</li><li>Right to a second opinion</li></ul></LegalSectionBlock>
      <LegalSectionBlock id="responsibilities" title="Your Responsibilities"><ul className="list-disc pl-5 space-y-1"><li>Provide accurate and complete health information</li><li>Follow agreed treatment plans</li><li>Treat hospital staff and other patients with respect</li><li>Notify us if you cannot attend an appointment</li><li>Inform us of changes in your condition</li></ul></LegalSectionBlock>
    </LegalLayout>
  );
}
