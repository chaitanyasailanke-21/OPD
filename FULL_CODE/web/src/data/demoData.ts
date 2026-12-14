/**
 * demoData.ts — public department and doctor data.
 * Demo entries removed. Populate from the online database or hospital.ts config.
 */
export interface DemoDepartment {
  id: string;
  name: string;
  description: string;
  doctorCount: number;
  services: string[];
}

export interface DemoDoctor {
  id: string;
  name: string;
  specialty: string;
  departmentId: string;
  distanceKm?: number;
}

export const DEMO_DEPARTMENTS: DemoDepartment[] = [];
export const DEMO_DOCTORS: DemoDoctor[] = [];
