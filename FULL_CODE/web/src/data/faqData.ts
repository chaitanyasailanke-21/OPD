export type FAQCategory =
  | 'Using the site'
  | 'Triage and safety'
  | 'Appointments'
  | 'Privacy and data'
  | 'Medicines and care plans'
  | 'Emergencies';

export interface FAQ {
  id: string;
  category: FAQCategory;
  question: string;
  answer: string;
  keywords: string[];
}

export const FAQ_CATEGORIES: FAQCategory[] = [
  'Using the site',
  'Triage and safety',
  'Appointments',
  'Privacy and data',
  'Medicines and care plans',
  'Emergencies',
];

export const FAQS: FAQ[] = [
  {
    id: 'site-1',
    category: 'Using the site',
    question: 'How do staff get access?',
    answer:
      'Staff access is limited to Nurse and Admin accounts provisioned by the project owner. Public account creation is not available.',
    keywords: ['register', 'account', 'sign up', 'create', 'staff'],
  },
  {
    id: 'site-2',
    category: 'Using the site',
    question: 'I forgot my password. What do I do?',
    answer:
      'Ask the project owner to reset your staff account password. The prototype does not provide public password resets.',
    keywords: ['password', 'forgot', 'reset', 'login'],
  },
  {
    id: 'triage-1',
    category: 'Triage and safety',
    question: 'What is smart triage?',
    answer:
      'Smart triage is a system that helps identify how urgent your condition is. You answer questions about your symptoms, and the system suggests a priority level. A nurse or doctor always reviews and makes the final decision. The system is decision support only.',
    keywords: ['triage', 'smart', 'priority', 'urgency'],
  },
  {
    id: 'triage-2',
    category: 'Triage and safety',
    question: 'Does the system diagnose my condition?',
    answer:
      'No. The system only helps identify how urgent your condition is. A qualified doctor examines you and makes the diagnosis.',
    keywords: ['diagnose', 'diagnosis', 'ai', 'condition'],
  },
  {
    id: 'triage-3',
    category: 'Triage and safety',
    question: 'What if I have a life-threatening emergency?',
    answer:
      'Call 108 (ambulance) or 112 (emergency services) immediately. Do not rely on this website in a true emergency.',
    keywords: ['emergency', 'life threatening', '108', '112', 'ambulance'],
  },
  {
    id: 'appt-1',
    category: 'Appointments',
    question: 'Can I book an appointment online?',
    answer:
      'Yes. Go to Appointments and choose a department or doctor. You will see available time slots and can book instantly.',
    keywords: ['book', 'appointment', 'online', 'schedule'],
  },
  {
    id: 'appt-2',
    category: 'Appointments',
    question: 'How do I cancel an appointment?',
    answer:
      'Go to My Appointments and click Cancel next to the appointment. The slot will immediately become available again.',
    keywords: ['cancel', 'appointment'],
  },
  {
    id: 'appt-3',
    category: 'Appointments',
    question: 'What if no slots are available?',
    answer:
      'Try a different date or a doctor in the same department. You can also walk in and register at the OPD counter.',
    keywords: ['no slots', 'full', 'walk in', 'opd'],
  },
  {
    id: 'privacy-1',
    category: 'Privacy and data',
    question: 'Is my health information safe?',
    answer:
      'Yes. Your data is encrypted in transit and at rest. We never share your information without your consent.',
    keywords: ['safe', 'secure', 'privacy', 'data', 'encryption'],
  },
  {
    id: 'privacy-2',
    category: 'Privacy and data',
    question: 'Who can see my health records?',
    answer:
      'Only you and the medical staff treating you. We do not share your health information with third parties.',
    keywords: ['see', 'access', 'records', 'who'],
  },
  {
    id: 'meds-1',
    category: 'Medicines and care plans',
    question: 'What is a care plan?',
    answer:
      'A care plan is a simple document in your preferred language explaining what medicines to take, when to take them, and when to come back for a follow-up.',
    keywords: ['care plan', 'discharge', 'medicines', 'instructions'],
  },
  {
    id: 'meds-2',
    category: 'Medicines and care plans',
    question: 'Can I print my care plan?',
    answer: 'Yes. The care plan has a Print button and a Download PDF option.',
    keywords: ['print', 'download', 'pdf', 'care plan'],
  },
  {
    id: 'em-1',
    category: 'Emergencies',
    question: 'What number do I call in an emergency?',
    answer:
      'Call 108 for an ambulance or 112 for emergency services. These are free, available 24/7, and work from any phone in India.',
    keywords: ['108', '112', 'emergency', 'call', 'ambulance', 'number'],
  },
  {
    id: 'em-2',
    category: 'Emergencies',
    question: 'Can I request an ambulance through the website?',
    answer:
      'Yes, there is an Emergency button on this site. However, you must also call 108 or 112 directly. The website is not a substitute for emergency services.',
    keywords: ['ambulance', 'request', 'emergency', 'button', 'website'],
  },
];
