/**
 * appointmentService.ts
 * Firestore-backed appointment scheduling for Government Hospital TriageIQ.
 * All people, clinics, and partner data are DEMO DATA — not real patients or staff.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  Timestamp,
  runTransaction,
  orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DemoDoctor {
  id: string;
  name: string;
  department:
    | 'General Medicine'
    | 'Pediatrics'
    | 'Cardiology'
    | 'Orthopedics'
    | 'Gynecology';
  location: { lat: number; lng: number; clinic: string };
  schedule: Record<string, { start: string; end: string; slotDuration: number }>;
  languages: string[];
  demoFlag: true;
}

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  date: string;
  slot: string;
  status: 'confirmed' | 'cancelled' | 'completed';
  createdAt: Timestamp;
  symptoms?: string;
  doctorName: string;
  department: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Haversine distance in kilometres between two lat/lng points.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Parse "HH:MM" into total minutes from midnight. */
function parseMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Add `minutes` to an "HH:MM" string and return a new "HH:MM" string. */
function addMinutes(time: string, minutes: number): string {
  const total = parseMinutes(time) + minutes;
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

const DAY_NAMES = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

// ---------------------------------------------------------------------------
// DEMO_DOCTORS constant (usable offline / without Firestore)
// ---------------------------------------------------------------------------

type WeekdaySchedule = Record<
  string,
  { start: string; end: string; slotDuration: number }
>;

const WEEKDAY_SCHEDULE: WeekdaySchedule = {
  monday:    { start: '09:00', end: '17:00', slotDuration: 30 },
  tuesday:   { start: '09:00', end: '17:00', slotDuration: 30 },
  wednesday: { start: '09:00', end: '17:00', slotDuration: 30 },
  thursday:  { start: '09:00', end: '17:00', slotDuration: 30 },
  friday:    { start: '09:00', end: '17:00', slotDuration: 30 },
  saturday:  { start: '09:00', end: '17:00', slotDuration: 30 },
};

const OPD_CLINIC = 'Government Hospital OPD (DEMO)';

export const DEMO_DOCTORS: DemoDoctor[] = [
  {
    id: 'dr-sharma',
    name: 'Dr. A. Sharma (DEMO)',
    department: 'General Medicine',
    location: { lat: 17.5544, lng: 78.3706, clinic: OPD_CLINIC },
    schedule: WEEKDAY_SCHEDULE,
    languages: ['English', 'Telugu'],
    demoFlag: true,
  },
  {
    id: 'dr-reddy',
    name: 'Dr. B. Reddy (DEMO)',
    department: 'Pediatrics',
    location: { lat: 17.558, lng: 78.375, clinic: OPD_CLINIC },
    schedule: WEEKDAY_SCHEDULE,
    languages: ['English', 'Telugu'],
    demoFlag: true,
  },
  {
    id: 'dr-nair',
    name: 'Dr. C. Nair (DEMO)',
    department: 'Cardiology',
    location: { lat: 17.551, lng: 78.366, clinic: OPD_CLINIC },
    schedule: WEEKDAY_SCHEDULE,
    languages: ['English', 'Telugu'],
    demoFlag: true,
  },
  {
    id: 'dr-rao',
    name: 'Dr. D. Rao (DEMO)',
    department: 'Orthopedics',
    location: { lat: 17.56, lng: 78.38, clinic: OPD_CLINIC },
    schedule: WEEKDAY_SCHEDULE,
    languages: ['English', 'Telugu'],
    demoFlag: true,
  },
  {
    id: 'dr-patel',
    name: 'Dr. E. Patel (DEMO)',
    department: 'Gynecology',
    location: { lat: 17.549, lng: 78.362, clinic: OPD_CLINIC },
    schedule: WEEKDAY_SCHEDULE,
    languages: ['English', 'Telugu'],
    demoFlag: true,
  },
  {
    id: 'dr-kumar',
    name: 'Dr. F. Kumar (DEMO)',
    department: 'General Medicine',
    location: { lat: 17.5555, lng: 78.372, clinic: OPD_CLINIC },
    schedule: WEEKDAY_SCHEDULE,
    languages: ['English', 'Telugu'],
    demoFlag: true,
  },
  {
    id: 'dr-singh',
    name: 'Dr. G. Singh (DEMO)',
    department: 'Pediatrics',
    location: { lat: 17.553, lng: 78.369, clinic: OPD_CLINIC },
    schedule: WEEKDAY_SCHEDULE,
    languages: ['English', 'Telugu'],
    demoFlag: true,
  },
  {
    id: 'dr-gupta',
    name: 'Dr. H. Gupta (DEMO)',
    department: 'Cardiology',
    location: { lat: 17.557, lng: 78.374, clinic: OPD_CLINIC },
    schedule: WEEKDAY_SCHEDULE,
    languages: ['English', 'Telugu'],
    demoFlag: true,
  },
  {
    id: 'dr-verma',
    name: 'Dr. I. Verma (DEMO)',
    department: 'Orthopedics',
    location: { lat: 17.5505, lng: 78.365, clinic: OPD_CLINIC },
    schedule: WEEKDAY_SCHEDULE,
    languages: ['English', 'Telugu'],
    demoFlag: true,
  },
  {
    id: 'dr-iyer',
    name: 'Dr. J. Iyer (DEMO)',
    department: 'Gynecology',
    location: { lat: 17.559, lng: 78.377, clinic: OPD_CLINIC },
    schedule: WEEKDAY_SCHEDULE,
    languages: ['English', 'Telugu'],
    demoFlag: true,
  },
];

// ---------------------------------------------------------------------------
// generateSlots
// ---------------------------------------------------------------------------

/**
 * Returns all time slots for a doctor on a given date, with availability flags.
 * Slots that already have a confirmed/completed appointment are marked unavailable.
 */
export async function generateSlots(
  doctor: DemoDoctor,
  date: string,
): Promise<{ time: string; available: boolean }[]> {
  try {
    const dateObj = new Date(date);
    const weekday = DAY_NAMES[dateObj.getDay()];
    const daySchedule = doctor.schedule[weekday];

    if (!daySchedule) {
      // Doctor does not work on this day
      return [];
    }

    // Build the full list of slot times
    const slots: string[] = [];
    let current = daySchedule.start;
    while (parseMinutes(current) < parseMinutes(daySchedule.end)) {
      slots.push(current);
      current = addMinutes(current, daySchedule.slotDuration);
    }

    // Fetch booked slots for this doctor/date
    const apptQuery = query(
      collection(db, 'appointments'),
      where('doctorId', '==', doctor.id),
      where('date', '==', date),
      where('status', '!=', 'cancelled'),
    );
    const snapshot = await getDocs(apptQuery);
    const bookedSlots = new Set(snapshot.docs.map(d => (d.data() as Appointment).slot));

    return slots.map(time => ({ time, available: !bookedSlots.has(time) }));
  } catch (error) {
    throw new Error(
      `generateSlots failed for doctor ${doctor.id} on ${date}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

// ---------------------------------------------------------------------------
// bookAppointment
// ---------------------------------------------------------------------------

interface BookAppointmentParams {
  doctor: DemoDoctor;
  date: string;
  slot: string;
  patientId: string;
  symptoms?: string;
}

/**
 * Books an appointment using a Firestore transaction to prevent double-booking.
 * Throws if the slot is already taken or if the patient has an overlapping appointment.
 */
export async function bookAppointment({
  doctor,
  date,
  slot,
  patientId,
  symptoms,
}: BookAppointmentParams): Promise<Appointment> {
  // Doc ID: replace ":" with "-" to avoid Firestore path issues
  const docId = `${doctor.id}_${date}_${slot.replace(/:/g, '-')}`;
  const apptRef = doc(db, 'appointments', docId);

  try {
    await runTransaction(db, async tx => {
      // 1. Check if the slot is already taken
      const existing = await tx.get(apptRef);
      if (existing.exists() && (existing.data() as Appointment).status === 'confirmed') {
        throw new Error('Slot already booked');
      }

      // 2. Check for patient overlap on the same date (within ±30 min)
      //    runTransaction does not support query snapshots, so we read outside
      //    the transaction and accept a small TOCTOU window for the overlap check only.
      //    The critical atomicity (slot uniqueness) is still guaranteed by the tx.get above.
      const slotMinutes = parseMinutes(slot);
      const patientQuery = query(
        collection(db, 'appointments'),
        where('patientId', '==', patientId),
        where('date', '==', date),
        where('status', '!=', 'cancelled'),
      );
      // getDocs outside the transaction (Firestore SDK limitation for queries in tx)
      const patientSnap = await getDocs(patientQuery);
      for (const d of patientSnap.docs) {
        if (d.id === docId) continue; // same slot we're writing — skip
        const existingSlot = (d.data() as Appointment).slot;
        if (Math.abs(parseMinutes(existingSlot) - slotMinutes) < 30) {
          throw new Error('You already have an appointment at this time');
        }
      }

      // 3. Write the new appointment
      const newAppt: Omit<Appointment, 'id'> = {
        patientId,
        doctorId: doctor.id,
        date,
        slot,
        status: 'confirmed',
        createdAt: Timestamp.now(),
        doctorName: doctor.name,
        department: doctor.department,
        ...(symptoms !== undefined ? { symptoms } : {}),
      };
      tx.set(apptRef, newAppt);
    });

    return { id: docId, ...(await getDoc(apptRef)).data() } as Appointment;
  } catch (error) {
    // Re-throw domain errors as-is; wrap unexpected errors
    if (
      error instanceof Error &&
      (error.message === 'Slot already booked' ||
        error.message === 'You already have an appointment at this time')
    ) {
      throw error;
    }
    throw new Error(
      `bookAppointment failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

// ---------------------------------------------------------------------------
// cancelAppointment
// ---------------------------------------------------------------------------

/** Sets an appointment's status to 'cancelled'. */
export async function cancelAppointment(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'appointments', id), { status: 'cancelled' });
  } catch (error) {
    throw new Error(
      `cancelAppointment failed for id ${id}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

// ---------------------------------------------------------------------------
// getPatientAppointments
// ---------------------------------------------------------------------------

/** Returns all appointments for a patient, ordered by date descending. */
export async function getPatientAppointments(patientId: string): Promise<Appointment[]> {
  try {
    const q = query(
      collection(db, 'appointments'),
      where('patientId', '==', patientId),
      orderBy('date', 'desc'),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Appointment));
  } catch (error) {
    throw new Error(
      `getPatientAppointments failed for patient ${patientId}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

// ---------------------------------------------------------------------------
// seedDemoDoctors
// ---------------------------------------------------------------------------

/**
 * Writes DEMO_DOCTORS to the `doctors` Firestore collection.
 * Skips any document that already exists.
 */
export async function seedDemoDoctors(): Promise<void> {
  try {
    for (const doctor of DEMO_DOCTORS) {
      const ref = doc(db, 'doctors', doctor.id);
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id, ...data } = doctor;
        await setDoc(ref, data);
      }
    }
  } catch (error) {
    throw new Error(
      `seedDemoDoctors failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

// ---------------------------------------------------------------------------
// getDoctors / getDoctorById
// ---------------------------------------------------------------------------

/** Fetches all doctor documents from the `doctors` collection. */
export async function getDoctors(): Promise<DemoDoctor[]> {
  try {
    const snapshot = await getDocs(collection(db, 'doctors'));
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as DemoDoctor));
  } catch (error) {
    throw new Error(
      `getDoctors failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/** Fetches a single doctor by Firestore document ID. Returns null if not found. */
export async function getDoctorById(id: string): Promise<DemoDoctor | null> {
  try {
    const snapshot = await getDoc(doc(db, 'doctors', id));
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as DemoDoctor;
  } catch (error) {
    throw new Error(
      `getDoctorById failed for id ${id}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
