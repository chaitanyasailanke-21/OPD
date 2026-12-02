/**
 * hospitalInfo.ts — Official contact, accreditation, and media data for GH.
 *
 * Photo strategy:
 *  - emblem: bundled from src/assets/images/ — it's a logo that must
 *    always render, even offline, so Vite bundles it.
 *  - campusPhoto / emergencyPhoto: served from /public/images/real/ so they
 *    can be replaced without a rebuild and are picked up by the
 *    optimize-images script.  Use <HospitalImage id="…" /> for safe loading.
 */

import ghEmblem from '../assets/images/gh_official_emblem_1794312601436.jpg';

export interface HospitalOfficialProfile {
  name: string;
  shortName: string;
  tagline: string;
  officialWebsite: string;
  address: {
    line1: string;
    area: string;
    district: string;
    state: string;
    pinCode: string;
    full: string;
    landmark: string;
  };
  contacts: {
    reception: string;
    emergencyHotline: string;
    ambulance24x7: string;
    email: string;
  };
  workingHours: {
    opd: string;
    emergency: string;
    ipdVisiting: string;
    diagnostics: string;
  };
  accreditation: {
    nmcApproved: boolean;
    incApproved: boolean;
    nabhAccredited: boolean;
    affiliatedUniversity: string;
    establishedYear: number;
  };
  /**
   * media.emblem  — bundled import (always available, even if /public is empty)
   * media.campusPhoto / emergencyPhoto — public paths; use HospitalImage for
   * graceful fallback if the file hasn't been placed yet.
   */
  media: {
    emblem: string;
    campusPhoto: string;
    emergencyPhoto: string;
  };
}

export const GH_OFFICIAL_INFO: HospitalOfficialProfile = {
  name: 'Government Hospital Institute of Medical Sciences & Hospital',
  shortName: 'GH',
  tagline: 'Excellence in Healthcare, Medical Education & Clinical Patient Flow',
  officialWebsite: 'https://www.governmenthospital.example',
  address: {
    line1: 'Beside MLRIT',
    area: 'Dundigal, Gandi Maisamma',
    district: 'Medchal-Malkajgiri District',
    state: 'Telangana',
    pinCode: '500043',
    full: 'Beside MLRIT, Dundigal, Gandi Maisamma, Medchal-Malkajgiri District, Telangana 500043',
    landmark: 'Beside MLR Institute of Technology (MLRIT), Dundigal',
  },
  contacts: {
    reception: '+91 80556 67888',
    emergencyHotline: '+91 80556 67888',
    ambulance24x7: '108 / +91 80556 67888 (24/7 Available)',
    email: 'governmenthospital@gmail.com',
  },
  workingHours: {
    opd: 'Mon - Sat: 9:00 AM - 4:00 PM',
    emergency: '24/7 Round the Clock (365 Days)',
    ipdVisiting: 'Morning: 11:00 AM - 1:00 PM | Evening: 5:00 PM - 7:00 PM',
    diagnostics: '24/7 STAT Radiology, Blood Bank & Central Lab Analyzers',
  },
  accreditation: {
    nmcApproved: true,
    incApproved: true,
    nabhAccredited: true,
    affiliatedUniversity: 'Kaloji Narayana Rao University of Health Sciences (KNRUHS), Warangal',
    establishedYear: 2023,
  },
  media: {
    // Bundled emblem — always available
    emblem: ghEmblem,
    // Public photos — served from /public/images/real/
    campusPhoto:    '/images/real/campus.jpg',
    emergencyPhoto: '/images/real/emergency-entrance.jpg',
  },
};
