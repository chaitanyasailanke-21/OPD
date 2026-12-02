import React, { useEffect } from 'react';
import { LegalLayout, LegalSectionBlock } from '../../components/common/LegalLayout';
export function GrievancePage() {
  useEffect(() => { document.title = 'Grievance Redressal — Government Hospital'; }, []);
  return (
    <LegalLayout title="Grievance Redressal" version="1.0" lastUpdated="[To be confirmed]" sections={[{id:'right',label:'Right to Complain'},{id:'how',label:'How to File'},{id:'timeline',label:'Response Timeline'},{id:'escalation',label:'Escalation'}]}>
      <LegalSectionBlock id="right" title="Right to Complain"><p>Every patient and user has the right to raise a complaint about services, staff, or the platform.</p></LegalSectionBlock>
      <LegalSectionBlock id="how" title="How to File a Grievance"><p><strong>Email:</strong> grievance@governmenthospital.example [Placeholder]</p><p><strong>Phone:</strong> [Phone — to be confirmed]</p><p><strong>In person:</strong> Patient Relations Office, Government Hospital, Dundigal</p></LegalSectionBlock>
      <LegalSectionBlock id="timeline" title="Response Timeline"><p>We aim to acknowledge your complaint within 2 working days and provide a full response within 7 working days.</p></LegalSectionBlock>
      <LegalSectionBlock id="escalation" title="Escalation"><p>If not satisfied, you may escalate to the Hospital Medical Director or the relevant state health authority.</p></LegalSectionBlock>
    </LegalLayout>
  );
}
