export type TimeSlot = 'morning' | 'afternoon' | 'evening' | 'night';

export const TIME_SLOT_HOURS: Record<TimeSlot, number> = {
  morning: 8,
  afternoon: 13,
  evening: 18,
  night: 22,
};

export interface MedicineSchedule {
  id: string;
  patientId: string;
  name: string;
  dose: string;
  times: TimeSlot[];
  startDate: string;
  endDate: string;
  withFood: 'with' | 'without' | 'either';
  notes?: string;
  active: boolean;
  createdAt: string;
}

export type DoseStatus = 'scheduled' | 'taken' | 'skipped' | 'missed';
export type DoseClassification = 'on_time' | 'late' | 'missed' | 'skipped' | 'upcoming';
export type DoseSource = 'manual' | 'pillbox';

export interface DoseEvent {
  id: string;
  medicineId: string;
  medicineName: string;
  dose: string;
  patientId: string;
  dueTime: Date;
  takenTime?: Date;
  timeSlot: TimeSlot;
  status: DoseStatus;
  source: DoseSource;
  withFood: 'with' | 'without' | 'either';
}

export interface AdherenceInsight {
  patientId: string;
  weeklyAdherence: number;
  previousWeekAdherence: number;
  bestTimeOfDay: TimeSlot | null;
  mostMissedMedicine: string | null;
  trend: 'improving' | 'stable' | 'declining';
  tip: string;
}

export interface CaregiverAlert {
  id: string;
  caregiverId: string;
  patientId: string;
  patientName: string;
  medicineId: string;
  medicineName: string;
  missedAt: Date;
  acknowledged: boolean;
}
