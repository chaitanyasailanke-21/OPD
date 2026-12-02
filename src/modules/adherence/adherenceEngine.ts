import type {
  MedicineSchedule,
  DoseEvent,
  DoseClassification,
  AdherenceInsight,
  TimeSlot,
  CaregiverAlert,
} from './types';
import { TIME_SLOT_HOURS } from './types';

let ctr = 0;
const mkId = () => `dose-${Date.now()}-${++ctr}`;

export function generateSchedule(
  medicine: MedicineSchedule,
  startDate: Date,
  endDate: Date,
): DoseEvent[] {
  const events: DoseEvent[] = [];
  const cur = new Date(startDate);
  cur.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  while (cur <= end) {
    for (const slot of medicine.times) {
      const due = new Date(cur);
      due.setHours(TIME_SLOT_HOURS[slot], 0, 0, 0);
      events.push({
        id: mkId(),
        medicineId: medicine.id,
        medicineName: medicine.name,
        dose: medicine.dose,
        patientId: medicine.patientId,
        dueTime: new Date(due),
        timeSlot: slot,
        status: 'scheduled',
        source: 'manual',
        withFood: medicine.withFood,
      });
    }
    cur.setDate(cur.getDate() + 1);
  }

  return events;
}

export function classifyDose(dueTime: Date, takenTime: Date): DoseClassification {
  const diff = (takenTime.getTime() - dueTime.getTime()) / 60000;
  return Math.abs(diff) <= 60 ? 'on_time' : diff > 60 && diff <= 180 ? 'late' : 'missed';
}

export function detectMissed(events: DoseEvent[], now: Date): DoseEvent[] {
  return events.filter(
    e => e.status === 'scheduled' && now.getTime() - e.dueTime.getTime() > 3 * 3600000,
  );
}

export function adherencePct(events: DoseEvent[], from: Date, to: Date): number {
  const r = events.filter(e => e.dueTime >= from && e.dueTime <= to);
  if (!r.length) return 0;
  const taken = r.filter(e => e.status === 'taken').length;
  const counted = r.filter(e => e.status !== 'scheduled').length;
  return counted ? Math.round((taken / counted) * 100) : 0;
}

export function computeInsights(
  events: DoseEvent[],
  medicines: MedicineSchedule[],
): AdherenceInsight | null {
  if (!events.length || !medicines.length) return null;
  const pid = medicines[0].patientId;
  const now = new Date();
  const wa = new Date(now.getTime() - 7 * 86400000);
  const twa = new Date(now.getTime() - 14 * 86400000);

  const weekly = adherencePct(events, wa, now);
  const prevWeek = adherencePct(events, twa, wa);

  const slotTaken: Record<TimeSlot, number> = {
    morning: 0,
    afternoon: 0,
    evening: 0,
    night: 0,
  };
  events
    .filter(e => e.dueTime >= wa && e.status === 'taken')
    .forEach(e => slotTaken[e.timeSlot]++);

  const bestSlot =
    (Object.entries(slotTaken) as [TimeSlot, number][]).sort(([, a], [, b]) => b - a)[0]?.[0] ??
    null;

  const mc: Record<string, number> = {};
  events
    .filter(e => e.dueTime >= wa && e.status === 'missed')
    .forEach(e => {
      mc[e.medicineName] = (mc[e.medicineName] ?? 0) + 1;
    });
  const mostMissed =
    Object.entries(mc).sort(([, a], [, b]) => b - a)[0]?.[0] ?? null;

  const trend: AdherenceInsight['trend'] =
    weekly > prevWeek + 5 ? 'improving' : weekly < prevWeek - 5 ? 'declining' : 'stable';

  const tip =
    trend === 'declining'
      ? 'Try setting a phone alarm for each dose time.'
      : mostMissed
        ? `Keep ${mostMissed} visible in a place you see often.`
        : weekly >= 90
          ? 'Excellent! You are taking your medicines consistently.'
          : 'Great job staying on track with your medicines!';

  return {
    patientId: pid,
    weeklyAdherence: weekly,
    previousWeekAdherence: prevWeek,
    bestTimeOfDay: bestSlot,
    mostMissedMedicine: mostMissed,
    trend,
    tip,
  };
}

export function buildCaregiverAlert(params: {
  caregiverId: string;
  patientId: string;
  patientName: string;
  medicineId: string;
  medicineName: string;
  existingAlerts: CaregiverAlert[];
  now: Date;
}): CaregiverAlert | null {
  const { caregiverId, patientId, medicineId, existingAlerts, now } = params;
  const today = now.toDateString();

  if (
    existingAlerts.some(
      a =>
        a.caregiverId === caregiverId &&
        a.patientId === patientId &&
        a.medicineId === medicineId &&
        new Date(a.missedAt).toDateString() === today,
    )
  ) {
    return null;
  }

  return {
    id: `alert-${Date.now()}`,
    caregiverId,
    patientId,
    patientName: params.patientName,
    medicineId,
    medicineName: params.medicineName,
    missedAt: now,
    acknowledged: false,
  };
}
