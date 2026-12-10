/**
 * hospitalInfo.ts — Official hospital profile data for GH.
 *
 * Identity-scrubbed per the v2 spec: no address, contacts, working
 * hours, accreditation, website, or location photos. The only phone
 * numbers allowed anywhere are the national emergency numbers
 * (108 / 112), which live in BRAND.emergencyNumbers.
 *
 * The emblem is bundled from src/assets/images/ so it always
 * renders, even offline.
 */

import ghEmblem from '../assets/images/gh_official_emblem_1794312601436.jpg';
import { BRAND, HOSPITAL_CONFIG } from '../config/hospital';

export interface HospitalOfficialProfile {
  name: string;
  shortName: string;
  /** Clinical department names (generic) */
  departments: readonly string[];
  /** Contact-free operational settings */
  settings: {
    emergencyNumbers: readonly string[];
  };
  /** Bundled logo asset — always available, even if /public is empty */
  media: {
    emblem: string;
  };
}

export const GH_OFFICIAL_INFO: HospitalOfficialProfile = {
  name: BRAND.hospitalName,
  shortName: BRAND.shortName,
  departments: HOSPITAL_CONFIG.departments,
  settings: {
    emergencyNumbers: HOSPITAL_CONFIG.settings.emergencyNumbers,
  },
  media: {
    emblem: ghEmblem,
  },
};
