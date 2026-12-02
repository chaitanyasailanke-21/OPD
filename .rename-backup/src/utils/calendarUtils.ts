import type { Appointment } from '../services/appointmentService';

function icsDate(d: string, t: string): string {
  return d.replace(/-/g, '') + `T${t.replace(':', '')}00`;
}

function addMin(t: string, m: number): string {
  const [h, mi] = t.split(':').map(Number);
  const tot = h * 60 + mi + m;
  return `${String(Math.floor(tot / 60)).padStart(2, '0')}:${String(tot % 60).padStart(2, '0')}`;
}

export function generateICS(appointment: Appointment): void {
  const start = icsDate(appointment.date, appointment.slot);
  const end = icsDate(appointment.date, addMin(appointment.slot, 30));
  const now = new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15);

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Arundhathi Hospital//TriageIQ//EN',
    'BEGIN:VEVENT',
    `UID:${appointment.id}@aims.hospital`,
    `DTSTAMP:${now}Z`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:Appointment with ${appointment.doctorName}`,
    `DESCRIPTION:${appointment.department} at Arundhathi Hospital (DEMO)`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `appointment-${appointment.id}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
