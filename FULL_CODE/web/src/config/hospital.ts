/**
 * hospital.ts — Single source of truth for public-facing hospital facts.
 *
 * Edit this file to update the landing page quick-facts strip and
 * services grid without touching component code.
 *
 * Per the identity-scrub spec: no address, phone, website, campus or
 * photo fields live here. The only phone numbers allowed anywhere are
 * the national emergency numbers 108 and 112 (see BRAND.emergencyNumbers).
 *
 * IMPORTANT: Do NOT put real patient data or secrets here.
 */

/**
 * BRAND — single source of truth for product and hospital naming.
 * All user-visible brand strings should come from here (or from
 * BRAND is the sole identity source; no facility contact or address is stored here.
 */
export const BRAND = {
  productName: 'Chandrapuri District Hospital',
  shortName: 'CDH',
  hospitalName: 'Chandrapuri District Hospital',
  emergencyNumbers: ['108', '112'],
} as const;

export interface ServiceCard {
  id: string;
  /** lucide-react icon key — resolved in LandingPage */
  iconKey: 'siren' | 'heart-pulse' | 'stethoscope' | 'flask-conical';
  /** Used as card title text */
  label: string;
  /** Short description shown under the label */
  description: string;
}

export interface QuickFact {
  id: string;
  /** Short badge text (keep under ~40 chars) */
  label: string;
  /** lucide-react icon name as a string — resolved in LandingPage */
  iconKey: 'award' | 'clock' | 'map-pin' | 'stethoscope' | 'activity' | 'shield-check';
}

export const HOSPITAL_CONFIG = {
  /** Official short name shown in headings */
  shortName: BRAND.shortName,

  /** Full legal name */
  fullName: BRAND.hospitalName,

  /** Clinical departments (generic names — no place identifiers) */
  departments: [
    'General Medicine',
    'Pediatrics',
    'Cardiology',
    'Orthopedics',
    'Gynecology',
  ] as const,

  /** Operational display settings (contact-free) */
  settings: {
    emergencyNumbers: BRAND.emergencyNumbers,
  } as const,

  /**
   * Quick-facts strip (3–5 items work best at mobile width).
   * Order matters — first item is most prominent.
   */
  quickFacts: [
    { id: 'emergency', iconKey: 'clock',         label: '24 × 7 Emergency & Critical Care'  },
    { id: 'departments', iconKey: 'stethoscope', label: 'Multi-Specialty Clinical Departments' },
  ] satisfies QuickFact[],

  /**
   * Service cards — flat icon + text, no photos.
   */
  services: [
    {
      id: 'emergency',
      iconKey: 'siren',
      label: 'Emergency & Trauma',
      description: 'Resuscitation bays, trauma team, and 24 × 7 consultant cover for all emergencies.',
    },
    {
      id: 'icu',
      iconKey: 'heart-pulse',
      label: 'Intensive Care Unit',
      description: 'Medical and surgical ICUs with ventilator support, continuous monitoring, and specialist review.',
    },
    {
      id: 'opd',
      iconKey: 'stethoscope',
      label: 'Outpatient Clinics',
      description: 'Multi-specialty OPD Monday to Saturday. Walk-in and appointment available.',
    },
    {
      id: 'lab',
      iconKey: 'flask-conical',
      label: 'Diagnostics & Laboratory',
      description: 'Central laboratory, radiology, and imaging available round the clock.',
    },
  ] satisfies ServiceCard[],
} as const;
