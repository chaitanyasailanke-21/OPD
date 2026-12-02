/**
 * AppointmentsPage.tsx — /app/appointments
 * P12: Book appointments with DEMO doctors, sorted by distance.
 * Who sees it: Patient, Nurse
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  MapPin,
  Calendar,
  Clock,
  Check,
  X,
  Download,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import {
  DEMO_DOCTORS,
  haversineKm,
  generateSlots,
  bookAppointment,
  cancelAppointment,
  getPatientAppointments,
  type DemoDoctor,
  type Appointment,
} from '../services/appointmentService';
import { generateICS } from '../utils/calendarUtils';
import { useAuth } from '../context/AuthContext';

// ---------------------------------------------------------------------------
// Local types
// ---------------------------------------------------------------------------

interface TimeSlot {
  time: string;
  available: boolean;
}

type Step = 1 | 2 | 3 | 4;
type TabId = 'book' | 'my';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function today(): string {
  return new Date().toISOString().split('T')[0];
}

function next14Days(): string[] {
  const days: string[] = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    days.push(d.toISOString().split('T')[0]);
  }
  return days;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function formatTime(slot: string): string {
  const [h, m] = slot.split(':').map(Number);
  const ampm = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function AppointmentsPage() {
  const { user } = useAuth();
  const patientId = user?.id ?? 'demo-patient';

  const [tab, setTab] = useState<TabId>('book');
  const [step, setStep] = useState<Step>(1);

  // Step 1
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('');

  // Step 2
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationError, setLocationError] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState<DemoDoctor | null>(null);

  // Step 3
  const [selectedDate, setSelectedDate] = useState(today());
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');

  // Step 4 / booking
  const [symptoms, setSymptoms] = useState('');
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);

  // My appointments
  const [myAppts, setMyAppts] = useState<Appointment[]>([]);
  const [apptLoading, setApptLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState('');

  useEffect(() => {
    document.title = 'Appointments — Arundhathi Hospital';
  }, []);

  const departments = [...new Set(DEMO_DOCTORS.map(d => d.department))];

  // Filter + sort doctors for step 2
  const filteredDoctors = DEMO_DOCTORS.filter(d => {
    const matchDept = !selectedDept || d.department === selectedDept;
    const matchSearch =
      !searchQuery ||
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.department.toLowerCase().includes(searchQuery.toLowerCase());
    return matchDept && matchSearch;
  }).sort((a, b) => {
    if (!userLocation) return 0;
    return (
      haversineKm(userLocation.lat, userLocation.lng, a.location.lat, a.location.lng) -
      haversineKm(userLocation.lat, userLocation.lng, b.location.lat, b.location.lng)
    );
  });

  function requestLocation() {
    if (!navigator.geolocation) {
      setLocationError('Location not supported on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationError('');
      },
      () => {
        setLocationError('Location access denied. Doctors listed alphabetically.');
      },
    );
  }

  const loadSlots = useCallback(async () => {
    if (!selectedDoctor || !selectedDate) return;
    setSlotsLoading(true);
    setSelectedSlot('');
    try {
      const s = await generateSlots(selectedDoctor, selectedDate);
      setSlots(s);
    } catch {
      setSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  }, [selectedDoctor, selectedDate]);

  useEffect(() => {
    if (step === 3 && selectedDoctor) {
      loadSlots();
    }
  }, [step, selectedDoctor, selectedDate, loadSlots]);

  const loadMyAppts = useCallback(async () => {
    setApptLoading(true);
    try {
      const appts = await getPatientAppointments(patientId);
      setMyAppts(appts);
    } catch {
      setMyAppts([]);
    } finally {
      setApptLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    if (tab === 'my') {
      loadMyAppts();
    }
  }, [tab, loadMyAppts]);

  async function handleBook() {
    if (!selectedDoctor || !selectedSlot) return;
    setBooking(true);
    setBookingError('');
    try {
      const appt = await bookAppointment({
        doctor: selectedDoctor,
        date: selectedDate,
        slot: selectedSlot,
        patientId,
        symptoms,
      });
      setConfirmedAppt(appt);
      setStep(4);
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : 'Booking failed. Please try again.',
      );
    } finally {
      setBooking(false);
    }
  }

  async function handleCancel(id: string) {
    setCancellingId(id);
    try {
      await cancelAppointment(id);
      setMyAppts(prev =>
        prev.map(a => (a.id === id ? { ...a, status: 'cancelled' as const } : a)),
      );
    } catch {
      // silent failure — appointment status unchanged in UI
    } finally {
      setCancellingId('');
    }
  }

  function resetBooking() {
    setStep(1);
    setSelectedDoctor(null);
    setConfirmedAppt(null);
    setSelectedSlot('');
    setSymptoms('');
    setBookingError('');
  }

  // ---------------------------------------------------------------------------
  // Sub-components
  // ---------------------------------------------------------------------------

  const StepIndicator = () => (
    <nav aria-label="Booking steps" className="flex items-center gap-2 mb-6">
      {([1, 2, 3] as const).map((n, i) => (
        <React.Fragment key={n}>
          <div
            className={`flex items-center gap-1.5 ${
              step > n
                ? 'text-[#0B5FA5]'
                : step === n
                  ? 'text-[#12263F]'
                  : 'text-[#5B6B7F]'
            }`}
          >
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold border-2 ${
                step > n
                  ? 'bg-[#0B5FA5] border-[#0B5FA5] text-white'
                  : step === n
                    ? 'border-[#0B5FA5] text-[#0B5FA5]'
                    : 'border-[#CBD5E1] text-[#5B6B7F]'
              }`}
            >
              {step > n ? <Check className="w-3.5 h-3.5" /> : n}
            </span>
            <span className="hidden sm:inline text-xs font-medium">
              {['Choose', 'Pick time', 'Confirm'][i]}
            </span>
          </div>
          {i < 2 && (
            <div
              className={`flex-1 h-px ${step > n ? 'bg-[#0B5FA5]' : 'bg-[#CBD5E1]'}`}
            />
          )}
        </React.Fragment>
      ))}
    </nav>
  );

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <main id="main-content" className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-[28px] font-semibold text-[#12263F] mb-6">Appointments</h1>

      {/* Tabs */}
      <div className="flex border-b border-[#CBD5E1] mb-8" role="tablist">
        {(['book', 'my'] as const).map(t => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              if (t === 'book') setStep(1);
            }}
            className={`min-h-[44px] px-5 text-sm font-medium border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] ${
              tab === t
                ? 'border-[#0B5FA5] text-[#0B5FA5]'
                : 'border-transparent text-[#5B6B7F] hover:text-[#12263F]'
            }`}
          >
            {t === 'book' ? 'Book appointment' : 'My appointments'}
          </button>
        ))}
      </div>

      {/* ── BOOKING TAB ───────────────────────────────────────────── */}
      {tab === 'book' && (
        <div>
          {step < 4 && <StepIndicator />}

          {/* ── Step 1: Choose department ── */}
          {step === 1 && (
            <div className="space-y-6">
              <h2 className="text-[20px] font-semibold text-[#12263F]">Choose a department</h2>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {(['All departments', ...departments] as string[]).map(dept => (
                  <button
                    key={dept}
                    onClick={() => setSelectedDept(dept === 'All departments' ? '' : dept)}
                    className={`min-h-[64px] px-4 py-3 border rounded-lg text-sm font-medium text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] ${
                      (dept === 'All departments' && !selectedDept) || selectedDept === dept
                        ? 'border-[#0B5FA5] bg-blue-50 text-[#0B5FA5]'
                        : 'border-[#CBD5E1] text-[#12263F] hover:bg-[#F7F9FC]'
                    }`}
                  >
                    {dept}
                  </button>
                ))}
              </div>

              <div>
                <label
                  htmlFor="doctor-search"
                  className="block text-sm font-medium text-[#12263F] mb-1"
                >
                  Or search by doctor name
                </label>
                <input
                  id="doctor-search"
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="e.g. Dr. Sharma"
                  className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-4 text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]"
                />
              </div>

              <button
                onClick={() => setStep(2)}
                className="min-h-[44px] px-6 bg-[#0B5FA5] text-white rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] font-medium text-sm flex items-center gap-2"
              >
                Next: Pick a doctor <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* ── Step 2: Doctor list sorted by distance ── */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[20px] font-semibold text-[#12263F]">Pick a doctor</h2>
                <button
                  onClick={() => setStep(1)}
                  className="text-sm text-[#5B6B7F] hover:text-[#12263F] flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] rounded"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" /> Back
                </button>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={requestLocation}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] rounded-lg text-sm text-[#12263F] hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
                >
                  <MapPin className="w-4 h-4 text-[#0B5FA5]" aria-hidden="true" />
                  Use my location
                </button>
                {userLocation && (
                  <span className="text-sm text-green-700">✓ Location detected</span>
                )}
              </div>

              {locationError && (
                <p className="text-sm text-[#5B6B7F]" role="status">
                  {locationError}
                </p>
              )}

              {filteredDoctors.length === 0 ? (
                <p className="text-[#5B6B7F] py-6 text-center">
                  No doctors match your criteria.
                </p>
              ) : (
                <ul className="divide-y divide-[#CBD5E1] border border-[#CBD5E1] rounded-lg bg-white">
                  {filteredDoctors.map(doc => {
                    const dist = userLocation
                      ? haversineKm(
                          userLocation.lat,
                          userLocation.lng,
                          doc.location.lat,
                          doc.location.lng,
                        )
                      : null;
                    return (
                      <li key={doc.id} className="p-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <p className="font-semibold text-[#12263F]">{doc.name}</p>
                            <p className="text-sm text-[#5B6B7F] mt-0.5">
                              {doc.department} · {doc.languages.join(', ')}
                            </p>
                            {dist !== null && (
                              <p className="text-sm text-[#0B5FA5] mt-0.5 flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                                {dist.toFixed(1)} km away
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => {
                              setSelectedDoctor(doc);
                              setStep(3);
                            }}
                            className="flex-shrink-0 min-h-[44px] px-5 bg-[#0B5FA5] text-white text-sm rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
                          >
                            Book
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* ── Step 3: Date + slot ── */}
          {step === 3 && selectedDoctor && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[20px] font-semibold text-[#12263F]">Pick a time</h2>
                  <p className="text-sm text-[#5B6B7F] mt-0.5">
                    {selectedDoctor.name} · {selectedDoctor.department}
                  </p>
                </div>
                <button
                  onClick={() => setStep(2)}
                  className="text-sm text-[#5B6B7F] hover:text-[#12263F] flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] rounded"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" /> Back
                </button>
              </div>

              {/* Date picker */}
              <div>
                <p className="text-sm font-medium text-[#12263F] mb-2">Select date</p>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {next14Days().map(day => (
                    <button
                      key={day}
                      onClick={() => setSelectedDate(day)}
                      className={`flex-shrink-0 flex flex-col items-center min-w-[64px] min-h-[64px] p-2 rounded-lg border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] ${
                        selectedDate === day
                          ? 'bg-[#0B5FA5] border-[#0B5FA5] text-white'
                          : 'border-[#CBD5E1] text-[#12263F] hover:bg-[#F7F9FC]'
                      }`}
                    >
                      <span>
                        {new Date(day).toLocaleDateString('en-IN', { weekday: 'short' })}
                      </span>
                      <span className="text-base font-semibold">{new Date(day).getDate()}</span>
                      <span>
                        {new Date(day).toLocaleDateString('en-IN', { month: 'short' })}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Symptoms (optional) */}
              <div>
                <label
                  htmlFor="symptoms"
                  className="block text-sm font-medium text-[#12263F] mb-1"
                >
                  Symptoms / reason for visit{' '}
                  <span className="text-[#5B6B7F] font-normal">(optional)</span>
                </label>
                <textarea
                  id="symptoms"
                  value={symptoms}
                  onChange={e => setSymptoms(e.target.value)}
                  rows={2}
                  placeholder="e.g. Fever and cough for 3 days"
                  className="w-full border border-[#CBD5E1] rounded-lg px-4 py-2 text-sm text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5] resize-none"
                />
              </div>

              {/* Slot grid */}
              <div>
                <p className="text-sm font-medium text-[#12263F] mb-2">Select time</p>
                {slotsLoading ? (
                  <p className="text-[#5B6B7F] text-sm" role="status">
                    Loading available slots…
                  </p>
                ) : slots.length === 0 ? (
                  <p className="text-[#5B6B7F] text-sm">No slots available on this date.</p>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {slots.map(s => (
                      <button
                        key={s.time}
                        onClick={() => s.available && setSelectedSlot(s.time)}
                        disabled={!s.available}
                        aria-pressed={selectedSlot === s.time}
                        className={`min-h-[44px] px-2 rounded-lg border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] ${
                          !s.available
                            ? 'bg-[#F7F9FC] border-[#CBD5E1] text-[#5B6B7F] cursor-not-allowed line-through'
                            : selectedSlot === s.time
                              ? 'bg-[#0B5FA5] border-[#0B5FA5] text-white'
                              : 'border-[#CBD5E1] text-[#12263F] hover:bg-[#F7F9FC]'
                        }`}
                      >
                        {s.available ? formatTime(s.time) : 'Booked'}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={handleBook}
                disabled={!selectedSlot || booking}
                className="min-h-[44px] px-6 bg-[#0B5FA5] text-white rounded-lg hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] font-medium text-sm"
              >
                {booking ? 'Booking…' : 'Confirm booking'}
              </button>

              {bookingError && (
                <p className="text-red-600 text-sm" role="alert">
                  {bookingError}
                </p>
              )}
            </div>
          )}

          {/* ── Step 4: Success ── */}
          {step === 4 && confirmedAppt && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                  <Check className="w-5 h-5 text-green-700" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-[20px] font-semibold text-[#12263F]">
                    Appointment confirmed
                  </h2>
                  <p className="text-sm text-[#5B6B7F]">We look forward to seeing you.</p>
                </div>
              </div>

              <div className="border border-[#CBD5E1] rounded-lg bg-white p-5 space-y-3">
                <div className="flex items-center gap-2 text-[#12263F]">
                  <Calendar className="w-4 h-4 text-[#0B5FA5]" aria-hidden="true" />
                  <span className="font-medium">{formatDate(confirmedAppt.date)}</span>
                </div>
                <div className="flex items-center gap-2 text-[#12263F]">
                  <Clock className="w-4 h-4 text-[#0B5FA5]" aria-hidden="true" />
                  <span>{formatTime(confirmedAppt.slot)}</span>
                </div>
                <p className="text-sm text-[#5B6B7F]">
                  {confirmedAppt.doctorName} · {confirmedAppt.department}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => generateICS(confirmedAppt)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] rounded-lg text-sm text-[#12263F] hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
                >
                  <Download className="w-4 h-4" aria-hidden="true" /> Add to calendar (.ics)
                </button>
                <button
                  onClick={() => setTab('my')}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] rounded-lg text-sm text-[#12263F] hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
                >
                  My appointments
                </button>
                <button
                  onClick={resetBooking}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] rounded-lg text-sm text-[#12263F] hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
                >
                  Book another
                </button>
              </div>

              <p className="text-sm text-[#5B6B7F]">
                Decision support only. A clinician decides.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── MY APPOINTMENTS TAB ──────────────────────────────────────── */}
      {tab === 'my' && (
        <div className="space-y-5">
          <h2 className="text-[20px] font-semibold text-[#12263F]">My appointments</h2>

          {apptLoading ? (
            <p className="text-[#5B6B7F]" role="status">
              Loading…
            </p>
          ) : myAppts.length === 0 ? (
            <div className="border border-[#CBD5E1] rounded-lg p-8 text-center bg-white">
              <p className="text-[#5B6B7F] mb-4">No appointments yet.</p>
              <button
                onClick={() => setTab('book')}
                className="min-h-[44px] px-5 bg-[#0B5FA5] text-white text-sm rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
              >
                Book your first appointment
              </button>
            </div>
          ) : (
            <>
              {(['upcoming', 'past'] as const).map(section => {
                const nowDate = new Date().toISOString().split('T')[0];
                const sectionAppts =
                  section === 'upcoming'
                    ? myAppts.filter(a => a.date >= nowDate && a.status === 'confirmed')
                    : myAppts.filter(a => a.date < nowDate || a.status !== 'confirmed');
                if (!sectionAppts.length) return null;
                return (
                  <div key={section}>
                    <h3 className="text-sm font-semibold text-[#5B6B7F] uppercase tracking-wide mb-3">
                      {section === 'upcoming' ? 'Upcoming' : 'Past & cancelled'}
                    </h3>
                    <ul className="divide-y divide-[#CBD5E1] border border-[#CBD5E1] rounded-lg bg-white">
                      {sectionAppts.map(appt => (
                        <li
                          key={appt.id}
                          className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div>
                            <p className="font-medium text-[#12263F]">{appt.doctorName}</p>
                            <p className="text-sm text-[#5B6B7F] mt-0.5">
                              {appt.department} · {formatDate(appt.date)} ·{' '}
                              {formatTime(appt.slot)}
                            </p>
                            <span
                              className={`inline-block mt-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ${
                                appt.status === 'confirmed'
                                  ? 'bg-green-100 text-green-800'
                                  : appt.status === 'cancelled'
                                    ? 'bg-gray-100 text-gray-700'
                                    : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {appt.status}
                            </span>
                          </div>
                          {appt.status === 'confirmed' && (
                            <button
                              onClick={() => handleCancel(appt.id)}
                              disabled={cancellingId === appt.id}
                              className="flex-shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-4 border border-[#CBD5E1] text-[#5B6B7F] text-sm rounded-lg hover:bg-red-50 hover:text-red-700 hover:border-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] disabled:opacity-50"
                            >
                              <X className="w-4 h-4" aria-hidden="true" />
                              {cancellingId === appt.id ? 'Cancelling…' : 'Cancel'}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </>
          )}

          <p className="text-sm text-[#5B6B7F]">
            Decision support only. A clinician decides.
          </p>
        </div>
      )}
    </main>
  );
}
