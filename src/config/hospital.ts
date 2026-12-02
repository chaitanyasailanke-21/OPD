/**
 * hospital.ts — Single source of truth for public-facing hospital facts.
 *
 * Edit this file to update the landing page quick-facts strip,
 * services grid, and contact section without touching component code.
 *
 * IMPORTANT: Do NOT put real patient data or secrets here.
 * Emergency phone and address are read from environment variables
 * (VITE_EMERGENCY_PHONE, VITE_HOSPITAL_ADDRESS) at runtime so they
 * can be set in .env.local without committing sensitive data.
 */

export interface ServiceCard {
  id: string;
  /** Used as <img alt="…"> text */
  label: string;
  /** Short description shown under the label */
  description: string;
  /** Path relative to /public — e.g. /images/services/emergency.jpg */
  imagePath: string;
  /** Tailwind gradient used as a CSS fallback when the image is absent */
  fallbackGradient: string;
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
  shortName: 'Government Hospital',

  /** Full legal name */
  fullName: 'Government Hospital',

  /** Campus identifier shown in breadcrumbs */
  campus: 'Dundigal',

  /** City + state shown in location chip */
  location: 'Dundigal, Hyderabad',

  /** Official website (external link) */
  website: '#',

  /**
   * Quick-facts strip (3–5 items work best at mobile width).
   * Order matters — first item is most prominent.
   */
  quickFacts: [
    { id: 'emergency', iconKey: 'clock', label: '24 x 7 Emergency & Critical Care' },
    { id: 'emergency', iconKey: 'clock',         label: '24 × 7 Emergency & Critical Care'  },
    { id: 'location',  iconKey: 'map-pin',       label: 'Dundigal, Hyderabad'               },
    
  ] satisfies QuickFact[],

  /**
   * Service cards — imagePath points to /public/images/real/.
   * The manifest image id (used with <HospitalImage>) is in the comments.
   * fallbackGradient is used when the file hasn't been placed yet.
   */
  services: [
    {
      id: 'emergency',       // manifest id: "emergency-entrance"
      label: 'Emergency & Trauma',
      description: 'Resuscitation bays, trauma team, and 24 × 7 consultant cover for all emergencies.',
      imagePath: '/images/real/emergency-entrance.jpg',
      fallbackGradient: 'from-red-900 to-red-700',
    },
    {
      id: 'icu',             // manifest id: "icu"
      label: 'Intensive Care Unit',
      description: 'Medical and surgical ICUs with ventilator support, continuous monitoring, and specialist review.',
      imagePath: '/images/real/icu.jpg',
      fallbackGradient: 'from-blue-900 to-blue-700',
    },
    {
      id: 'opd',             // manifest id: "opd-lobby"
      label: 'Outpatient Clinics',
      description: 'Multi-specialty OPD Monday to Saturday, 9 AM – 4 PM. Walk-in and appointment available.',
      imagePath: '/images/real/opd-lobby.jpg',
      fallbackGradient: 'from-teal-900 to-teal-700',
    },
    {
      id: 'lab',             // manifest id: "lab"
      label: 'Diagnostics & Laboratory',
      description: 'Central laboratory, radiology, and imaging available round the clock.',
      imagePath: '/images/real/lab.jpg',
      fallbackGradient: 'from-indigo-900 to-indigo-700',
    },
  ] satisfies ServiceCard[],
} as const;

