export interface DemoDepartment {
  id: string;
  name: string;
  description: string;
  doctorCount: number;
  services: string[];
}

export const DEMO_DEPARTMENTS: DemoDepartment[] = [
  {
    id: 'general-medicine',
    name: 'General Medicine',
    description:
      'Primary care for adults — common illnesses, chronic disease management, and general health concerns.',
    doctorCount: 4,
    services: [
      'General consultation',
      'Chronic disease management',
      'Preventive care',
      'Health checkups',
    ],
  },
  {
    id: 'pediatrics',
    name: 'Pediatrics',
    description: 'Specialised care for children from birth through adolescence.',
    doctorCount: 3,
    services: [
      'Well-child visits',
      'Immunisations',
      'Growth monitoring',
      'Childhood illness treatment',
    ],
  },
  {
    id: 'cardiology',
    name: 'Cardiology',
    description: 'Diagnosis and treatment of heart and blood vessel conditions.',
    doctorCount: 2,
    services: [
      'ECG',
      'Echocardiography',
      'Hypertension management',
      'Cardiac rehabilitation',
    ],
  },
  {
    id: 'orthopedics',
    name: 'Orthopedics',
    description: 'Care for bones, joints, muscles, and the musculoskeletal system.',
    doctorCount: 2,
    services: [
      'Fracture care',
      'Joint pain management',
      'Physiotherapy referrals',
      'Sports injuries',
    ],
  },
  {
    id: 'gynecology',
    name: 'Gynecology',
    description:
      "Women's health including maternity care, reproductive health, and gynaecological conditions.",
    doctorCount: 3,
    services: [
      'Antenatal care',
      'Postnatal care',
      'Family planning',
      'Gynaecological examinations',
    ],
  },
];
