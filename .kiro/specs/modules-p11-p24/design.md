# Design Document: Government Hospital TriageIQ Modules P11-P24

**Version:** 1.1  
**Date:** 2024-12-01  
**Spec:** modules-p11-p24  
**Status:** Updated

---

## Overview

This design covers 14 major modules (P11-P24) for Government Hospital TriageIQ, a decision-support web application for the outpatient department of Government Hospital, Dundigal. These modules extend the existing platform (P01-P10) with patient-facing services, clinical workflows, and administrative tools.

### 1.1 Context

**Existing Stack:**
- Frontend: React 19, TypeScript (strict), Vite, Tailwind CSS v4
- Backend: FastAPI, SQLAlchemy, SQLite (existing) + Firebase Auth & Firestore (new modules)
- Icons: lucide-react
- Charts: Recharts
- Testing: Vitest
- Clinical logic: src/engine (unchanged)

**Existing Pages (P01-P10):**
- Public: Home, login, register, password reset/recovery
- Authenticated: App shell with role guards, nurse triage console, queue management, rules page, doctor workspace

### 1.2 Modules Overview

| Module | Route | Users | Purpose | Scope |
|--------|-------|-------|---------|-------|
| P11 | /app/emergency | Patient, Nurse | Emergency requests & live ambulance tracking | Partial (UI only, no Firestore real-time) |
| P12 | /app/appointments | Patient, Nurse | Find nearby doctors, book appointments | Implemented |
| P13 | /app/consult | Patient, Doctor | Instant video/chat consultation with live captions | Deferred |
| P14 | /app/careplan | Doctor, Patient | Generate verified care plans with fridge sheets | Implemented |
| P15 | /app/coordinator | Care Coordinator, Doctor | Readmission risk scoring & call lists | Deferred |
| P16 | /app/medsafety | Nurse, Doctor | Medicine safety checks (interactions, duplicates) | Implemented |
| P17 | /app/medicines | Patient, Caregiver, Nurse | Medication adherence tracking | Implemented |
| P18 | /app/companion | Health Worker | Offline health protocol companion (PWA) | Deferred |
| P19 | /app/analytics | Admin, Doctor, Jury | Operational analytics & wait-time simulation | Implemented |
| P20 | /app/admin | Admin | User management, audit log, model monitoring | Partial (views enhanced, no Firebase Admin SDK) |
| P21 | /about, /departments, /doctors, /contact | Everyone | Hospital information pages | Implemented |
| P22 | /faqs | Everyone | Frequently asked questions | Implemented |
| P23 | /terms, /privacy, /disclaimer, etc. | Everyone | Legal & policy pages | Implemented |
| P24 | Various | Everyone | System pages (404, 403, offline, sitemap) | Implemented |

---

## Design Principles

### 2.1 Visual Design (Section 1 Requirements)

**Color System:**
- Primary blue: `#0B5FA5` (buttons, links, active states, focus rings)
- Triage colors: L1 `#D32F2F`, L2 `#F57C00`, L3 `#FBC02D`, L4 `#388E3C`, L5 `#1976D2`
- Red: Emergency button, danger alerts
- Neutrals: Text `#12263F`, secondary text `#5B6B7F`, borders `#D5DCE4`, background `#F7F9FC`, cards white
- **Remove teal accent** from existing theme

**Typography:**
- Font: Inter
- Sizes: Base 16px, page title 28px semibold, section heading 20px semibold, body 16px, helper text 14px
- Max line length: ~70 characters
- Alignment: Left (no centered paragraphs)

**Layout:**
- 8px spacing scale
- Generous white space
- Single column or simple two-column grid
- Tables, lists, forms over identical card grids

**Components:**
- 1px borders, 6-8px border radius
- No gradients, glass effects, blur, glows, decorative blobs, emoji, purple, stock photos
- Shadows only on dialogs and menus
- lucide-react icons, single stroke weight
- Touch targets ≥44px
- Contrast ≥4.5:1
- Respect `prefers-reduced-motion`

**Copy:**
- Short, specific, written for patients/nurses
- No marketing phrases: "seamless", "empower", "revolutionary", "cutting-edge"
- No lorem ipsum
- Real, useful wording
- Mark demo data as DEMO

### 2.2 Clinical Safety

1. **Decision support only** — footer on every clinical screen: "Decision support only. A clinician decides."
2. **No autonomous actions** — AI/models are advisory; qualified staff make all clinical decisions
3. **Alert fatigue mitigation** — few, serious alerts with specific actions (P16)
4. **Verification** — care plans verified against source (P14)
5. **Danger signs** — immediate escalation with clear instructions (P18)
6. **Transparency** — show confidence, limitations, assumptions

### 2.3 Technical Principles

1. **Minimal dependencies** — reuse existing stack, avoid new libraries unless necessary
2. **Offline-first where needed** — P18 PWA with service worker
3. **Real-time where needed** — Firestore `onSnapshot` for P11 ambulance tracking
4. **Deterministic first** — template-based outputs before AI (P14)
5. **Verification layers** — extract and compare for critical outputs (P14, P16)
6. **Clear error handling** — plain-language errors, loading states, empty states
7. **Accessibility** — keyboard nav, focus visible, labels, ARIA, semantic HTML
8. **Testing** — unit tests for logic, acceptance tests for critical paths
9. **Layouts** — The app uses four distinct layouts: `PublicLayout` (marketing/info pages), `StaffLayout` (clinical staff tools), `PortalLayout` (patient/caregiver portal), `EmergencyLayout` (emergency-specific shell)

---

## Architecture

The platform follows a layered architecture:

- **Layouts layer** — `PublicLayout`, `StaffLayout`, `PortalLayout`, `EmergencyLayout` wrap routes in the appropriate shell (nav, header, footer).
- **Pages & Views layer** — One file per route. Public pages in `src/pages/`, staff views in `src/components/views/`, feature UIs in `src/modules/`.
- **Services layer** — All Firestore / API access in `src/services/`. Feature-specific logic (e.g., drug resolution, simulation) lives alongside the module in `src/modules/`.
- **Engine layer** — `src/engine/` contains the clinical scoring logic. This layer is read-only; no module may modify it.
- **State layer** — Global app state via `src/context/HospitalContext.tsx`; authentication via `src/context/AuthContext.tsx`.

External integrations: Firebase Auth + Firestore (real-time, auth), OpenStreetMap / Leaflet (maps, no API key), Browser APIs (Geolocation, Notification, SpeechSynthesis, IndexedDB).

---

## Components and Interfaces

Shared UI primitives live in `src/components/common/`. Key components introduced by these modules:

| Component | Location | Purpose |
|-----------|----------|---------|
| `LegalLayout` | `components/common/` | Sticky TOC, version badge, print button, prototype banner for all 7 legal pages |
| `CookieBanner` | `components/common/` | Fixed bottom bar; persists accept/accept-all/customise choice to localStorage |
| `SkipToContent` | `components/common/` | Visually hidden skip link targeting `#main-content`; first child in PublicLayout and StaffLayout |
| `Skeleton` / `PageSkeleton` | `components/common/` | animate-pulse loading placeholder preset |
| `AnalyticsPage` | `components/views/` | KPI strip, charts, simulation sliders, model monitor panel |
| `AuditLogPage` | `components/views/` | Append-only audit table with actor/action/date filters and CSV export |
| `SettingsPage` | `components/views/` | Existing settings + data retention section + demo-patient delete |

Feature-module UIs (`CarePlanPage`, `MedSafetyPage`, `MedicinesPage`) expose no shared interface; they are self-contained routes.

---

## Data Models

Core data models are defined per module. Summary of key types:

- **P12 Appointments** — `Doctor`, `Appointment` (see Section 3.2)
- **P14 Care Plan** — `DischargeSummary`, `Medicine`, `FollowUp`, `CarePlan`, `VerificationResult` (see Section 3.4; TypeScript interfaces in `src/modules/careplan/types.ts`)
- **P16 Medicine Safety** — `MedicineSafetyCheck`, `ResolvedMedicine`, `SafetyAlert` (see Section 3.6; reference data in `src/data/drugs.json`, `src/data/interactions.json`)
- **P17 Adherence** — `MedicineSchedule`, `DoseEvent`, `DoseStatus`, `AdherenceInsight` (see Section 3.7; TypeScript types in `src/modules/adherence/types.ts`)
- **P19 Analytics** — `AnalyticsKPI`, `WaitTimeSimResult` (see Section 3.9)
- **P20 Admin** — `User`, `AuditEntry`, `ModelMonitor` (see Section 3.10)
- **P11 Emergency** — `AmbulanceRequest` (see Section 3.1; Firestore integration deferred to production)

Full interface definitions are in the per-module sections below.

---

## Module Design Details

### 3.1 P11: Emergency & Ambulance Tracker

**Inspiration:** ambulance-tracker repository (patient, hospital, driver roles with GPS and ETA) — credit in `docs/ATTRIBUTIONS.md`, copy no code.

**Technology Stack:**
- Maps: Leaflet + OpenStreetMap tiles (no API key)
- Location: Browser Geolocation API
- Real-time: Firestore `onSnapshot` on `ambulanceRequests` collection
- Fallback: Manual address entry

**Data Model (`ambulanceRequests` collection):**
```typescript
interface AmbulanceRequest {
  id: string;
  patientId: string;
  status: 'requested' | 'accepted' | 'on_way' | 'arrived' | 'completed';
  location: {
    lat: number;
    lng: number;
    address: string;
    manual: boolean;
  };
  reason: string; // from predefined chips
  requestedAt: Timestamp;
  acceptedAt?: Timestamp;
  arrivedAt?: Timestamp;
  driverId?: string;
  driverLocation?: {
    lat: number;
    lng: number;
    lastUpdate: Timestamp;
  };
  eta?: number; // minutes
}
```

**Screens:**

1. **Request Screen** (Patient view)
   - Large red button "I need an ambulance"
   - Phone links to 108 and 112 (always visible)
   - Safety message: "Call 108 or 112 for real emergencies"

2. **Confirm Sheet** (modal)
   - Detected location (or "Detecting...")
   - Editable address note
   - Reason chips (Accident, Chest pain, Difficulty breathing, Pregnancy complication, Other)
   - Confirm / Cancel buttons

3. **Tracking Screen** (Patient view)
   - Leaflet map with patient pin, ambulance pin
   - Status steps (Requested → Accepted → On the way → Arrived)
   - ETA badge "Estimated: X min"
   - Driver name, vehicle number (once accepted)
   - Cancel button (only when status = 'requested')

4. **Driver View** (`/app/driver`)
   - List of pending requests with location, reason, distance
   - Accept button
   - Active trip: map, patient location, status buttons (On the way, Arrived, Complete)
   - Location sharing toggle (auto-starts on Accept, stops on Complete)

5. **Hospital View** (`/app/emergency/hospital`)
   - List of active requests with status, ETA, patient name, location
   - View on map button

**Location Handling:**
- Request browser geolocation permission with clear text: "We need your location to send an ambulance"
- If denied: show manual address form (landmark, street, area dropdown)
- Driver position written every 5 seconds only during active trip

**ETA Calculation:**
- Straight-line distance (Haversine formula)
- Assumed speed: 40 km/h (configurable)
- Label: "Estimated: X min" (never "Arrives at X:XX")

**Demo Driver Simulation:**
- `scripts/demo_driver.ts`: simulates ambulance moving along predefined path
- Updates Firestore every 2 seconds
- Useful for testing without real GPS device

**Safety & Privacy:**
- Location stored only for active requests
- Automatic cleanup: completed requests archived after 24 hours
- Clear permission prompts
- 108/112 always visible

**Testing:**
- Permission denied → manual address works
- Two windows (patient + driver) show real-time updates
- Location sharing stops after "Arrived"
- ETA updates as ambulance moves

---

### 3.2 P12: Appointments & Nearby Doctors

**Purpose:** Find doctors by department/specialty, sort by distance, view availability, book without conflicts.

**Technology:**
- Distance: Haversine formula
- Conflict prevention: Firestore transactions with compound document ID
- Calendar: Custom date picker + time slot grid

**Data Models:**

```typescript
interface Doctor {
  id: string;
  name: string;
  department: string;
  location: {
    lat: number;
    lng: number;
    clinic: string;
  };
  schedule: {
    [day: string]: { start: string; end: string; slotDuration: number };
    // e.g., "monday": { start: "09:00", end: "17:00", slotDuration: 30 }
  };
  languages: string[];
  demoFlag: true; // mark as DEMO data
}

interface Appointment {
  id: string; // format: `{doctorId}_{date}_{slot}`
  patientId: string;
  doctorId: string;
  date: string; // YYYY-MM-DD
  slot: string; // HH:MM
  status: 'confirmed' | 'cancelled' | 'completed';
  createdAt: Timestamp;
  symptoms?: string;
}
```

**Booking Flow:**

1. **Step 1: Choose**
   - Department selector (dropdown or grid)
   - Or search by doctor name

2. **Step 2: Doctor List**
   - "Use my location" button (or manual area dropdown)
   - Doctors sorted by distance
   - Each card:
     - Name, photo placeholder
     - Department
     - Distance: "1.2 km away"
     - Next available slot: "Today, 2:30 PM" or "Tomorrow, 10:00 AM"
     - Languages spoken
     - Book button

3. **Step 3: Date & Time**
   - Calendar date picker (next 14 days)
   - Time slot grid (15-min or 30-min slots depending on doctor)
   - Booked slots: greyed out with "Booked"
   - Select slot → Continue

4. **Step 4: Confirm**
   - Patient details (pre-filled from profile)
   - Doctor, date, time
   - Optional: symptoms/reason (text area)
   - Confirm booking button
   - Success screen:
     - Appointment details
     - Download .ics calendar file
     - Buttons: Add to calendar, Cancel appointment, Reschedule

**My Appointments Tab:**
- Upcoming appointments (sorted by date/time)
- Past appointments
- Each card: doctor, date, time, status, actions (Cancel, Reschedule, View details)

**Conflict Prevention:**

1. **Same doctor, same slot:**
   - Document ID: `${doctorId}_${date}_${slot}`
   - Firestore transaction: attempt to create with this ID
   - If exists → transaction fails → show "This slot was just booked. Please choose another."

2. **Same patient, overlapping time:**
   - Query patient's appointments for the date
   - Check for overlap (appointment duration assumed 30 min unless specified)
   - Reject with message: "You already have an appointment at this time."

**Distance Calculation:**
```typescript
function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
```

**Slot Generation:**
```typescript
function generateSlots(schedule: Schedule, date: string, bookedSlots: string[]): Slot[] {
  const day = new Date(date).toLocaleDateString('en', { weekday: 'long' }).toLowerCase();
  const { start, end, slotDuration } = schedule[day] || {};
  if (!start || !end) return [];
  
  const slots: Slot[] = [];
  let current = parseTime(start);
  const endTime = parseTime(end);
  
  while (current < endTime) {
    const slotString = formatTime(current);
    slots.push({
      time: slotString,
      available: !bookedSlots.includes(slotString),
    });
    current += slotDuration * 60000; // milliseconds
  }
  return slots;
}
```

**Triage Integration:**
- When patient completes triage with Level 4 or 5 → show banner:
  - "Your condition is not urgent. Would you like to book an appointment instead of waiting?"
  - "Book appointment" button → redirects to /app/appointments

**Seed Data:**
- 10 demo doctors
- 5 departments: General Medicine, Pediatrics, Cardiology, Orthopedics, Gynecology
- Clearly marked DEMO
- Locations spread across Dundigal area

**Testing:**
- Two browsers booking same slot → only one succeeds
- Patient with existing appointment at 10:00 → cannot book overlapping slot at 10:15
- Doctors sort by distance correctly
- Cancelled slot becomes available again

---

### 3.3 P13: Tele-Consult (Instant Consultation)

**Purpose:** Instant or scheduled video/chat consultation with live captions and translation for dialect differences.

**Technology:**
- Video: Jitsi Meet (embedded via iframe API)
- Captions: Browser Web Speech API (SpeechRecognition)
- Translation: Gemini API via proxy (cached)
- Real-time: Firestore for queue and status

**Data Model:**

```typescript
interface Consultation {
  id: string;
  patientId: string;
  doctorId?: string;
  type: 'instant' | 'scheduled';
  status: 'waiting' | 'in_progress' | 'completed' | 'cancelled';
  reason: string;
  scheduledAt?: Timestamp;
  startedAt?: Timestamp;
  endedAt?: Timestamp;
  jitsiRoom: string; // random unguessable name
  notes?: string; // doctor's typed notes
  fee: number; // demo: 0
}
```

**Patient Flow:**

1. **Request Screen**
   - Choose reason (dropdown: General consultation, Follow-up, Second opinion, Other)
   - Type: "Consult now" or "Schedule for later"
   - If scheduled: date/time picker
   - Privacy badge: "Private room. Not recorded."
   - Fee: "Free for demo"
   - Consent screen: "I agree that this is a video consultation and not an emergency service."

2. **Waiting Room** (instant only)
   - Position in queue: "You are #3 in line"
   - Estimated wait: "About 10 minutes"
   - Cancel button

3. **Call Screen**
   - Jitsi iframe (top 60% of screen)
   - Live caption strip (below video):
     - Language selector: English, Telugu, Hindi
     - "Translate captions" toggle
     - Caption text with 2-line rolling display
   - Side panel (collapsible on mobile):
     - Chat
     - Share my care plan button
   - Controls:
     - Mute, Camera on/off, End call
     - Full screen
   - Footer: "Decision support only. A clinician decides."

**Doctor Side:**

1. **Queue Tab** (`/app/consult/queue`)
   - List of waiting patients
   - Each card: patient name, reason, triage badge (if assessed), wait time
   - Start call button

2. **Active Call Screen**
   - Same Jitsi iframe
   - Side panel:
     - Patient info (name, age, triage level if any)
     - Notes text area
     - Save to record button (saves to patient's consultation history)
   - Controls: Mute, Camera, End call

**Jitsi Integration:**

```typescript
// Generate random room name
function generateRoomName(): string {
  return `consultation_${crypto.randomUUID()}`;
}

// Embed Jitsi
function embedJitsi(roomName: string, containerEl: HTMLElement, displayName: string) {
  const domain = 'meet.jit.si'; // public server for demo
  const options = {
    roomName,
    width: '100%',
    height: '100%',
    parentNode: containerEl,
    configOverwrite: {
      startWithAudioMuted: false,
      startWithVideoMuted: false,
      enableWelcomePage: false,
      prejoinPageEnabled: false,
    },
    interfaceConfigOverwrite: {
      TOOLBAR_BUTTONS: ['microphone', 'camera', 'hangup', 'chat', 'fullscreen'],
    },
    userInfo: {
      displayName,
    },
  };
  const api = new (window as any).JitsiMeetExternalAPI(domain, options);
  return api;
}
```

**Live Captions:**

```typescript
// Web Speech API
const recognition = new ((window as any).webkitSpeechRecognition || (window as any).SpeechRecognition)();
recognition.continuous = true;
recognition.interimResults = true;
recognition.lang = 'en-US'; // or 'te-IN', 'hi-IN'

recognition.onresult = (event: any) => {
  const transcript = Array.from(event.results)
    .map((result: any) => result[0].transcript)
    .join('');
  
  if (translateEnabled) {
    translateText(transcript, targetLanguage).then(translated => {
      displayCaption(translated);
    });
  } else {
    displayCaption(transcript);
  }
};

recognition.start();
```

**Translation (via Gemini proxy):**

```typescript
async function translateText(text: string, targetLang: string): Promise<string> {
  const cacheKey = `translate_${text}_${targetLang}`;
  const cached = await getCachedTranslation(cacheKey);
  if (cached) return cached;
  
  const prompt = `Translate the following text to ${targetLang}. Return only the translation:\n\n${text}`;
  const result = await callGeminiProxy(prompt, { temperature: 0 });
  
  await cacheTranslation(cacheKey, result);
  return result;
}
```

**Privacy & Recording:**
- Never record audio or video
- Room name stored in Firestore, cleared after consultation ends
- Only doctor's typed notes are saved to patient record
- Clear privacy badge on consent screen and during call

**Fallbacks:**
- Web Speech API not supported → show message: "Live captions are not supported on this device."
- Jitsi fails to load → show error with retry button
- Network issues → "Connection unstable" banner

**Production Note:**
- Add to `docs/DECISIONS.md` and code comment:
  - "Public Jitsi server (meet.jit.si) is for demo only. Production must use self-hosted Jitsi or compliant HIPAA/GDPR provider."

**Testing:**
- Room name is random and unguessable
- Captions display or fallback message appears
- Consent screen blocks access until accepted
- Patient care plan can be shared (button works)
- Doctor notes save correctly

---

### 3.4 P14: Care Plan Generator & Fridge Sheet

**Principle:** Faithfulness beats fluency. Anything dropped, altered, or invented is a hard failure. Safe path is default.

**Design Approach:**
1. Structured input (deterministic)
2. Template-based generation (correct by construction)
3. Optional AI rewriting + verification
4. Fallback to template on verification failure

**Data Model:**

```typescript
interface DischargeSummary {
  patientId: string;
  date: string;
  medicines: Medicine[];
  warningSigns: string[];
  diet: string[];
  activity: string[];
  followUps: FollowUp[];
}

interface Medicine {
  name: string;
  dose: string;
  form: string; // tablet, syrup, injection
  frequency: string; // once daily, twice daily, etc.
  timing: string[]; // ['morning', 'night']
  duration: string; // 7 days, 2 weeks, etc.
  withFood: 'with' | 'without' | 'either';
  instructions?: string;
}

interface FollowUp {
  date: string;
  department: string;
  reason?: string;
}

interface CarePlan {
  source: DischargeSummary;
  templatePlan: string; // deterministic English
  aiPlan?: string; // optional simplified/translated
  language: 'en' | 'te';
  verified: boolean;
  verificationIssues?: string[];
  readabilityGrade?: number;
}
```

**Screens:**

1. **Tab 1: Source (Doctor view)**
   - Patient selector
   - Discharge date
   - Medicines section:
     - Repeatable rows with fields: Name, Dose, Form, Frequency, Timing (checkboxes), Duration, With food
     - Add medicine button
   - Warning signs:
     - Multi-line text area or chip input
     - Examples: "Fever above 100°F", "Difficulty breathing", "Severe pain"
   - Diet:
     - Chip input
     - Examples: "High protein", "Low salt", "Avoid spicy food"
   - Activity:
     - Chip input
     - Examples: "Complete bed rest", "Light walking", "No heavy lifting"
   - Follow-ups:
     - Repeatable rows: Date, Department, Reason
   - Generate plan button

2. **Tab 2: Plan (Patient view)**
   - Language toggle: English | తెలుగు
   - Verification banner:
     - Green: "✓ Verified against doctor's summary"
     - Red: "⚠ Mismatch found. Showing safe template version."
   - Readability badge: "Reading level: Class 8"
   - Four sections:
     
     **My Medicines:**
     ```
     | Medicine | Morning | Afternoon | Night | How to take |
     |----------|---------|-----------|-------|-------------|
     | Paracetamol 500mg | ✓ | | ✓ | After food |
     | Amoxicillin 250mg | ✓ | | ✓ | Before food |
     ```
     
     **Go to Hospital Immediately If:** (red box)
     - Fever above 100°F
     - Difficulty breathing
     - Severe pain
     
     **What to Eat and Do:**
     - Diet: High protein, low salt, avoid spicy food
     - Activity: Light walking, no heavy lifting
     
     **My Follow-Up Visits:**
     - 15 Jan 2025 — General Medicine — Check wound healing
     - 22 Jan 2025 — Surgery — Stitch removal

3. **Tab 3: Fridge Sheet**
   - One A4 page, printable
   - Large fonts (18px for medicine names, 24px for headings)
   - Medicine timetable (7-day grid, optional)
   - Warning signs in red box
   - Follow-up dates highlighted
   - Hospital phone number placeholder
   - Buttons:
     - Print
     - Download PDF (use browser print to PDF)
     - Read aloud

**Core Functions:**

```typescript
function buildTemplatePlan(source: DischargeSummary): string {
  let plan = "# My Care Plan\n\n";
  
  plan += "## My Medicines\n\n";
  plan += "| Medicine | Morning | Afternoon | Night | How to take |\n";
  plan += "|----------|---------|-----------|-------|-------------|\n";
  
  source.medicines.forEach(med => {
    const morning = med.timing.includes('morning') ? '✓' : '';
    const afternoon = med.timing.includes('afternoon') ? '✓' : '';
    const night = med.timing.includes('night') ? '✓' : '';
    const howTo = `${med.withFood === 'with' ? 'After food' : med.withFood === 'without' ? 'Before food' : 'Anytime'}`;
    plan += `| ${med.name} ${med.dose} | ${morning} | ${afternoon} | ${night} | ${howTo} |\n`;
  });
  
  plan += "\n## Go to Hospital Immediately If:\n\n";
  source.warningSigns.forEach(sign => {
    plan += `- ${sign}\n`;
  });
  
  plan += "\n## What to Eat and Do:\n\n";
  plan += "**Diet:**\n";
  source.diet.forEach(item => plan += `- ${item}\n`);
  plan += "\n**Activity:**\n";
  source.activity.forEach(item => plan += `- ${item}\n`);
  
  plan += "\n## My Follow-Up Visits:\n\n";
  source.followUps.forEach(fu => {
    plan += `- ${fu.date} — ${fu.department}${fu.reason ? ` — ${fu.reason}` : ''}\n`;
  });
  
  return plan;
}
```

```typescript
interface VerificationResult {
  ok: boolean;
  missing: string[]; // items in source but not in plan
  altered: string[]; // items changed (doses, frequencies)
  invented: string[]; // items in plan but not in source
}

function verifyPlan(source: DischargeSummary, planText: string): VerificationResult {
  const result: VerificationResult = { ok: true, missing: [], altered: [], invented: [] };
  
  // Extract all medicine names, doses, frequencies from plan
  const extractedMeds = extractMedicinesFromText(planText);
  
  // Check each source medicine appears correctly
  source.medicines.forEach(srcMed => {
    const found = extractedMeds.find(em => 
      normalizeString(em.name) === normalizeString(srcMed.name)
    );
    
    if (!found) {
      result.ok = false;
      result.missing.push(`${srcMed.name} ${srcMed.dose}`);
    } else {
      // Check dose matches
      if (normalizeString(found.dose) !== normalizeString(srcMed.dose)) {
        result.ok = false;
        result.altered.push(`${srcMed.name}: dose changed from ${srcMed.dose} to ${found.dose}`);
      }
      
      // Check frequency matches
      if (found.frequency !== srcMed.frequency) {
        result.ok = false;
        result.altered.push(`${srcMed.name}: frequency changed`);
      }
    }
  });
  
  // Check for invented medicines
  extractedMeds.forEach(em => {
    const found = source.medicines.find(sm => 
      normalizeString(sm.name) === normalizeString(em.name)
    );
    if (!found) {
      result.ok = false;
      result.invented.push(em.name);
    }
  });
  
  // Similarly verify warning signs, follow-ups, etc.
  
  return result;
}
```

```typescript
async function rewriteWithGemini(
  source: DischargeSummary,
  templatePlan: string,
  language: 'en' | 'te'
): Promise<{ text: string; verified: boolean; issues?: string[] }> {
  
  const prompt = language === 'en'
    ? `Rewrite the following medical care plan in simple English at a Class 8 reading level. Keep all medicine names, doses, numbers, and dates EXACTLY as written. Use short sentences. Do not add any medical advice not in the original.\n\n${templatePlan}`
    : `Translate the following medical care plan to Telugu. Keep all medicine names in English. Keep all numbers and dates EXACTLY as written. Use simple Telugu suitable for a Class 8 reader.\n\n${templatePlan}`;
  
  const aiText = await callGeminiProxy(prompt, { temperature: 0 });
  
  // Verify
  const verification = verifyPlan(source, aiText);
  
  if (!verification.ok) {
    return {
      text: templatePlan, // fallback to safe template
      verified: false,
      issues: [...verification.missing, ...verification.altered, ...verification.invented],
    };
  }
  
  return { text: aiText, verified: true };
}
```

```typescript
function calculateReadability(text: string): number {
  // Flesch-Kincaid Grade Level
  const sentences = text.split(/[.!?]+/).length;
  const words = text.split(/\s+/).length;
  const syllables = countSyllables(text);
  
  const grade = 0.39 * (words / sentences) + 11.8 * (syllables / words) - 15.59;
  return Math.round(grade * 10) / 10;
}

function countSyllables(text: string): number {
  // Simple syllable counter (count vowel groups)
  return text.toLowerCase().match(/[aeiou]+/g)?.length || 0;
}
```

**Telugu Font:**
- Load Noto Sans Telugu via Google Fonts or local
- Apply to Telugu text with `font-family: 'Noto Sans Telugu', sans-serif`

**7-Day Timetable (Stretch):**
```
| Time | Mon | Tue | Wed | Thu | Fri | Sat | Sun |
|------|-----|-----|-----|-----|-----|-----|-----|
| Morning | P, A | P, A | P, A | P, A | P, A | P, A | P, A |
| Night | P, A | P, A | P, A | P, A | P, A | P, A | P, A |

P = Paracetamol 500mg, A = Amoxicillin 250mg
```

**Read Aloud:**
```typescript
function readAloud(text: string, language: 'en' | 'te') {
  if (!window.speechSynthesis) {
    alert("Speech is not supported on this device.");
    return;
  }
  
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language === 'te' ? 'te-IN' : 'en-IN';
  
  const voices = window.speechSynthesis.getVoices();
  const targetVoice = voices.find(v => v.lang.startsWith(language === 'te' ? 'te' : 'en'));
  
  if (targetVoice) {
    utterance.voice = targetVoice;
  } else if (language === 'te') {
    alert("Telugu voice is not available on this device.");
    return;
  }
  
  window.speechSynthesis.speak(utterance);
}
```

**Print Stylesheet:**
```css
@media print {
  .fridge-sheet {
    width: 210mm;
    height: 297mm;
    padding: 20mm;
    font-size: 14pt;
  }
  
  .fridge-sheet h1 {
    font-size: 24pt;
    margin-bottom: 10mm;
  }
  
  .fridge-sheet .warning-signs {
    border: 2px solid #D32F2F;
    padding: 5mm;
    page-break-inside: avoid;
  }
  
  /* Hide buttons, navigation */
  button, nav, .no-print {
    display: none !important;
  }
}
```

**Warning in Docs:**
Add to `docs/DECISIONS.md`:
> Telugu translation must be reviewed by a native Telugu speaker before demo. Machine translation can produce unnatural phrasing even when numbers are correct. Consider hiring a medical translator for production.

**Testing:**
- Delete one medicine from AI-generated plan → verification fails, red banner, template shown
- Change dose from 500mg to 250mg → verification fails
- Invent a new instruction → verification fails
- Correct plan → green banner
- Fridge sheet prints on exactly one A4 page
- Readability grade displays
- Telugu text renders with correct font
- Read aloud works for English and Telugu (or shows clear message)

---

### 3.5 P15: Readmission Risk & Monday Call List

**Purpose:** Rank discharged patients by 30-day readmission risk, produce top-50 weekly call list, monitor for bias.

**Technology:**
- Model: Logistic regression (trained in Part G, exported to JSON)
- Data: 25k synthetic discharge records (provided or generated)
- Scoring: Client-side JSON model execution
- Drivers: Feature contributions translated to nurse language

**Data Model:**

```typescript
interface DischargeRecord {
  patientId: string;
  admissionId: string;
  dischargeDate: string;
  age: number;
  sex: 'M' | 'F';
  primaryDiagnosis: string;
  comorbidities: string[];
  lengthOfStay: number; // days
  medicineCount: number;
  labsOrdered: string[]; // e.g., ['HbA1c', 'Creatinine']
  labValues?: Record<string, number>;
  followUpBooked: boolean;
  priorAdmissions: number; // last 6 months
  payerType: 'government' | 'private' | 'self-pay';
}

interface RiskScore {
  patientId: string;
  score: number; // 0-1, calibrated probability
  drivers: string[]; // plain language
  recommendedAction: string;
  status: 'to_call' | 'called' | 'reached' | 'booked' | 'unreachable';
}

interface CallList {
  week: string; // YYYY-WW
  patients: RiskScore[];
  estimatedAvertedReadmissions: number;
}
```

**Screens:**

1. **KPI Strip (top)**
   - Discharged this week: 150
   - High risk (>30%): 42
   - Calls planned: 50
   - Estimated readmissions averted: 8.5 (editable assumption)

2. **Ranked Table**
   Columns:
   - Patient name
   - Risk % (sorted high to low)
   - Driver sentence (e.g., "11 medicines, no follow-up booked, 3rd admission in 6 months")
   - Recommended action (Pharmacist call, Book follow-up, Home visit)
   - Status (dropdown: To call, Called, Reached, Booked, Unreachable)
   - Actions: Call button, View record
   
   Filters:
   - Risk threshold slider (default: >20%)
   - Status filter
   - Date range

3. **Monday Call List Tab**
   - Exactly 50 patients (top 50 by risk)
   - Printable on one page
   - Format:
     ```
     1. John Doe | Age 65 | Risk 48% | 11 medicines, no follow-up | Call: 9876543210
        □ Reached  □ Booked  □ Unreachable  □ Refused
        Notes: _______________________________________________
     
     2. Jane Smith | Age 72 | Risk 45% | 3 readmissions, diabetes | Call: 9876543211
        □ Reached  □ Booked  □ Unreachable  □ Refused
        Notes: _______________________________________________
     ```
   - Call script box at top:
     ```
     "Hello, this is [Name] from Government Hospital. We're calling to check how you're doing after your recent discharge. Do you have a few minutes?"
     
     - Ask about medicines: Taking as prescribed? Any side effects?
     - Ask about symptoms: Any new problems?
     - Confirm follow-up: Do you have an appointment? Would you like help booking?
     ```

4. **Bias Audit Tab**
   - Performance by subgroup (charts):
     - Age groups: <40, 40-60, 60-80, >80
     - Sex: M, F
     - Payer type: Government, Private, Self-pay
   - Metrics per subgroup:
     - Positive rate (% flagged as high risk)
     - Precision (of those flagged, % actually readmitted)
     - Recall (of actual readmissions, % were flagged)
   - Mitigation note:
     ```
     This model was trained on historical data and may reflect existing disparities. 
     Weekly review required. If performance differs significantly by group, retrain 
     with balanced sampling or adjust threshold per group.
     ```

**Data Handling:**

```typescript
// Load synthetic data
async function loadDischargeData(): Promise<DischargeRecord[]> {
  const response = await fetch('/data/synthetic_discharges.json');
  return response.json();
}

// Handle missing labs
function preprocessRecord(record: DischargeRecord): Record<string, any> {
  const features: Record<string, any> = {
    age: record.age,
    sex_M: record.sex === 'M' ? 1 : 0,
    length_of_stay: record.lengthOfStay,
    medicine_count: record.medicineCount,
    follow_up_booked: record.followUpBooked ? 1 : 0,
    prior_admissions: record.priorAdmissions,
    payer_private: record.payerType === 'private' ? 1 : 0,
    payer_self: record.payerType === 'self-pay' ? 1 : 0,
  };
  
  // Lab features with missing indicator
  const labNames = ['HbA1c', 'Creatinine', 'Hemoglobin'];
  labNames.forEach(lab => {
    if (record.labValues?.[lab] !== undefined) {
      features[`lab_${lab}`] = record.labValues[lab];
      features[`lab_${lab}_missing`] = 0;
    } else {
      features[`lab_${lab}`] = 0;
      features[`lab_${lab}_missing`] = 1; // "not ordered" as a feature
    }
  });
  
  return features;
}

// De-duplicate patients
function deduplicatePatients(records: DischargeRecord[]): DischargeRecord[] {
  const unique = new Map<string, DischargeRecord>();
  
  records.forEach(record => {
    const key = `${normalizeName(record.patientId)}_${record.age}`;
    if (!unique.has(key)) {
      unique.set(key, record);
    }
  });
  
  return Array.from(unique.values());
}
```

**Scoring:**

```typescript
// Load logistic regression model (exported from Python)
interface LogisticModel {
  features: string[];
  coefficients: number[];
  intercept: number;
}

async function loadModel(): Promise<LogisticModel> {
  const response = await fetch('/models/readmission_model.json');
  return response.json();
}

function scorePatient(features: Record<string, number>, model: LogisticModel): number {
  let logit = model.intercept;
  
  model.features.forEach((feature, i) => {
    logit += (features[feature] || 0) * model.coefficients[i];
  });
  
  // Sigmoid
  return 1 / (1 + Math.exp(-logit));
}

// Feature contributions (drivers)
function computeDrivers(features: Record<string, number>, model: LogisticModel): string[] {
  const contributions: Array<{ feature: string; value: number }> = [];
  
  model.features.forEach((feature, i) => {
    const contrib = (features[feature] || 0) * model.coefficients[i];
    if (Math.abs(contrib) > 0.1) { // threshold
      contributions.push({ feature, value: contrib });
    }
  });
  
  // Sort by absolute value
  contributions.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  
  // Translate to nurse language
  const drivers = contributions.slice(0, 3).map(c => translateFeature(c.feature, c.value));
  return drivers;
}

function translateFeature(feature: string, value: number): string {
  const dictionary: Record<string, string> = {
    medicine_count: `${value > 0 ? 'High' : 'Low'} number of medicines`,
    follow_up_booked: value > 0 ? 'No follow-up booked' : 'Follow-up booked',
    prior_admissions: value > 0 ? 'Multiple recent admissions' : 'First admission',
    length_of_stay: value > 0 ? 'Long hospital stay' : 'Short stay',
    'lab_HbA1c_missing': 'Diabetes labs not ordered',
    // ... add more translations
  };
  
  return dictionary[feature] || feature;
}
```

**Top 50 Selection:**

```typescript
function selectTop50(scores: RiskScore[]): RiskScore[] {
  return scores
    .sort((a, b) => b.score - a.score)
    .slice(0, 50);
}
```

**Averted Estimate:**

```typescript
function estimateAvertedReadmissions(
  callList: RiskScore[],
  interventionEffect: number // e.g., 0.20 = 20% reduction
): number {
  const totalRisk = callList.reduce((sum, p) => sum + p.score, 0);
  return totalRisk * interventionEffect;
}

// UI: editable assumption
<input 
  type="number" 
  value={interventionEffect * 100} 
  onChange={e => setInterventionEffect(parseFloat(e.target.value) / 100)}
  min="0"
  max="100"
  step="1"
/>
<span>% (assumption)</span>
```

**Bias Audit:**

```typescript
interface BiasAuditData {
  subgroups: {
    name: string;
    positiveRate: number;
    precision: number;
    recall: number;
  }[];
}

async function loadBiasAudit(): Promise<BiasAuditData> {
  // Precomputed in training script
  const response = await fetch('/models/bias_audit.json');
  return response.json();
}
```

**Planned Readmissions:**
- Exclude from target: elective surgeries, scheduled procedures
- Note in docs: "Planned readmissions are excluded from the model target. See data preparation script for criteria."

**Testing:**
- Call list contains exactly 50 patients
- Each patient has a plain-language driver sentence
- Averted estimate updates when assumption changes
- Averted assumption is clearly labeled "assumption"
- Bias audit data loads and displays correctly

---

### 3.6 P16: Medicine Safety Check

**Principle:** Alert fatigue kills. Show few, serious alerts with specific actions.

**Technology:**
- Drug resolution: Fuse.js (fuzzy match) or Jaro-Winkler
- Reference: Small demo JSON files (not production-ready)
- Logic: Rule-based checks

**Data Files:**

`src/data/drugs.json` (40 common medicines):
```json
[
  {
    "generic": "paracetamol",
    "brands": ["Dolo", "Calpol", "Metacin"],
    "class": "analgesic",
    "renalAdjustment": false,
    "pregnancyCategory": "B",
    "commonDoses": ["500mg", "650mg"]
  },
  {
    "generic": "metformin",
    "brands": ["Glucophage", "Glycomet"],
    "class": "antidiabetic",
    "renalAdjustment": true,
    "eGFRThreshold": 30,
    "pregnancyCategory": "B"
  },
  // ... 38 more
]
```

`src/data/interactions.json`:
```json
[
  {
    "drug1": "warfarin",
    "drug2": "aspirin",
    "severity": "major",
    "issue": "Increased bleeding risk",
    "action": "Consider alternative to aspirin or monitor INR closely"
  },
  {
    "drug1": "ACE inhibitor",
    "drug2": "spironolactone",
    "severity": "moderate",
    "issue": "High potassium risk",
    "action": "Monitor potassium levels"
  },
  {
    "class1": "NSAID",
    "class2": "NSAID",
    "severity": "moderate",
    "issue": "Duplicate therapy",
    "action": "Use only one NSAID"
  },
  // ... more interactions
]
```

**Data Model:**

```typescript
interface MedicineSafetyCheck {
  patientAge: number;
  patientWeight: number;
  eGFR?: number; // estimated glomerular filtration rate
  pregnant: boolean;
  medicinesInput: string; // one per line
  resolvedMedicines: ResolvedMedicine[];
  alerts: SafetyAlert[];
  alertBurden: number; // 0-100 scale
}

interface ResolvedMedicine {
  input: string;
  generic?: string;
  confidence: number; // 0-1
  matched: boolean;
}

interface SafetyAlert {
  id: string;
  severity: 'major' | 'moderate' | 'minor';
  type: 'interaction' | 'duplicate' | 'renal' | 'pregnancy';
  drugsInvolved: string[];
  issue: string;
  action: string; // specific recommendation for prescriber
  confidence: string; // e.g., "High confidence (FDA interaction database)"
  limitations: string; // e.g., "Does not check for rare interactions"
}
```

**Screens:**

1. **Input Section**
   - Patient info:
     - Age (number)
     - Weight (number, optional for most checks)
     - eGFR (number, optional but needed for renal checks)
     - Pregnant? (checkbox)
   - Medicines:
     - Text area (one medicine per line)
     - Placeholder: "Enter medicines, one per line. Brand or generic names, misspellings OK."
     - Examples shown: "Dolo 650", "Metformn 500mg" (note typo)
   - Check button

2. **Resolved Medicines Table**
   | Input | Matched Generic | Confidence |
   |-------|-----------------|------------|
   | Dolo 650 | Paracetamol | 100% |
   | Metformn 500mg | Metformin | 95% (fuzzy match) |
   | Unknownab | (not resolved) | — |

3. **Alert List**
   - Sorted by severity (major first)
   - Each alert card:
     - Severity badge (color-coded)
     - Issue type icon
     - Drugs involved (highlighted)
     - One-line issue
     - Specific action for prescriber
     - Collapsible "Confidence and limitations" section
   
   Example:
   ```
   🔴 MAJOR
   Interaction: Warfarin + Aspirin
   
   Issue: Increased bleeding risk
   
   Action: Consider alternative to aspirin (e.g., clopidogrel) or monitor INR weekly
   
   ▼ Confidence and limitations
   Confidence: High (FDA interaction database)
   Limitations: Does not account for dose or patient-specific factors. A clinician decides.
   ```

4. **Banner (always visible)**
   ```
   ⚠️ No issue found does not mean the list is safe. A clinician decides.
   ```

5. **Toggle (bottom)**
   - "Show low-severity alerts" (off by default)
   - When enabled, minor alerts appear

**Core Functions:**

```typescript
import Fuse from 'fuse.js';

interface Drug {
  generic: string;
  brands: string[];
  class: string;
  renalAdjustment: boolean;
  eGFRThreshold?: number;
  pregnancyCategory: string;
}

async function loadDrugs(): Promise<Drug[]> {
  const response = await fetch('/data/drugs.json');
  return response.json();
}

function resolveDrug(input: string, drugs: Drug[]): ResolvedMedicine {
  const normalized = normalizeString(input);
  
  // Exact match on generic
  const exactGeneric = drugs.find(d => normalizeString(d.generic) === normalized);
  if (exactGeneric) {
    return { input, generic: exactGeneric.generic, confidence: 1.0, matched: true };
  }
  
  // Exact match on brand
  const exactBrand = drugs.find(d => 
    d.brands.some(b => normalizeString(b) === normalized)
  );
  if (exactBrand) {
    return { input, generic: exactBrand.generic, confidence: 1.0, matched: true };
  }
  
  // Fuzzy match
  const fuse = new Fuse(drugs, {
    keys: ['generic', 'brands'],
    threshold: 0.3, // 70% similarity
  });
  
  const results = fuse.search(normalized);
  if (results.length > 0 && results[0].score! < 0.3) {
    return {
      input,
      generic: results[0].item.generic,
      confidence: 1 - results[0].score!,
      matched: true,
    };
  }
  
  return { input, matched: false, confidence: 0 };
}

function normalizeString(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}
```

```typescript
interface Interaction {
  drug1?: string;
  drug2?: string;
  class1?: string;
  class2?: string;
  severity: 'major' | 'moderate' | 'minor';
  issue: string;
  action: string;
}

async function loadInteractions(): Promise<Interaction[]> {
  const response = await fetch('/data/interactions.json');
  return response.json();
}

function checkPatient(
  patient: { age: number; weight: number; eGFR?: number; pregnant: boolean },
  resolvedMeds: ResolvedMedicine[],
  drugs: Drug[],
  interactions: Interaction[]
): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];
  
  // 1. Check interactions
  for (let i = 0; i < resolvedMeds.length; i++) {
    for (let j = i + 1; j < resolvedMeds.length; j++) {
      const med1 = resolvedMeds[i];
      const med2 = resolvedMeds[j];
      
      if (!med1.matched || !med2.matched) continue;
      
      const drug1 = drugs.find(d => d.generic === med1.generic)!;
      const drug2 = drugs.find(d => d.generic === med2.generic)!;
      
      // Check specific drug interaction
      const interaction = interactions.find(i => 
        (i.drug1 === drug1.generic && i.drug2 === drug2.generic) ||
        (i.drug1 === drug2.generic && i.drug2 === drug1.generic)
      );
      
      if (interaction) {
        alerts.push({
          id: `interaction_${i}_${j}`,
          severity: interaction.severity,
          type: 'interaction',
          drugsInvolved: [drug1.generic, drug2.generic],
          issue: interaction.issue,
          action: interaction.action,
          confidence: 'High confidence (reference interaction database)',
          limitations: 'Does not account for dose, timing, or patient-specific factors',
        });
      }
      
      // Check class-based interaction
      const classInteraction = interactions.find(i => 
        (i.class1 === drug1.class && i.class2 === drug2.class) ||
        (i.class1 === drug2.class && i.class2 === drug1.class)
      );
      
      if (classInteraction) {
        alerts.push({
          id: `class_interaction_${i}_${j}`,
          severity: classInteraction.severity,
          type: classInteraction.severity === 'moderate' && drug1.class === drug2.class ? 'duplicate' : 'interaction',
          drugsInvolved: [drug1.generic, drug2.generic],
          issue: classInteraction.issue,
          action: classInteraction.action,
          confidence: 'Moderate confidence (class-based)',
          limitations: 'Some combinations within a class may be acceptable',
        });
      }
    }
  }
  
  // 2. Check renal dosing
  if (patient.eGFR !== undefined) {
    resolvedMeds.forEach(med => {
      if (!med.matched) return;
      const drug = drugs.find(d => d.generic === med.generic)!;
      
      if (drug.renalAdjustment && patient.eGFR! < (drug.eGFRThreshold || 30)) {
        alerts.push({
          id: `renal_${med.generic}`,
          severity: 'major',
          type: 'renal',
          drugsInvolved: [drug.generic],
          issue: `Dose adjustment or contraindication at eGFR ${patient.eGFR}`,
          action: `Review ${drug.generic} dosing for renal impairment or consider alternative`,
          confidence: 'High confidence (renal dosing guidelines)',
          limitations: 'eGFR estimate may vary by formula',
        });
      }
    });
  }
  
  // 3. Check pregnancy contraindications
  if (patient.pregnant) {
    resolvedMeds.forEach(med => {
      if (!med.matched) return;
      const drug = drugs.find(d => d.generic === med.generic)!;
      
      if (drug.pregnancyCategory === 'D' || drug.pregnancyCategory === 'X') {
        alerts.push({
          id: `pregnancy_${med.generic}`,
          severity: 'major',
          type: 'pregnancy',
          drugsInvolved: [drug.generic],
          issue: `Pregnancy category ${drug.pregnancyCategory}`,
          action: `Consider alternative to ${drug.generic} during pregnancy`,
          confidence: 'High confidence (FDA pregnancy categories)',
          limitations: 'Risk-benefit assessment required',
        });
      }
    });
  }
  
  // 4. Check for unresolved medicines
  resolvedMeds.forEach(med => {
    if (!med.matched) {
      alerts.push({
        id: `unresolved_${med.input}`,
        severity: 'minor',
        type: 'interaction', // placeholder
        drugsInvolved: [med.input],
        issue: 'Medicine not recognized',
        action: 'Verify spelling or enter generic name',
        confidence: 'N/A',
        limitations: 'Cannot check interactions for unrecognized medicines',
      });
    }
  });
  
  return alerts;
}
```

```typescript
function calculateAlertBurden(alerts: SafetyAlert[]): number {
  // Simple metric: weighted count
  const weights = { major: 10, moderate: 5, minor: 1 };
  const burden = alerts.reduce((sum, a) => sum + weights[a.severity], 0);
  return Math.min(burden, 100); // cap at 100
}
```

**UI Behavior:**
- Major alerts: red badge, expanded by default
- Moderate alerts: orange badge, collapsed by default
- Minor alerts: hidden by default unless toggle is on
- Alerts sorted: major → moderate → minor
- Each alert has a unique ID for tracking

**Eval Script:**
`scripts/eval_medsafety.ts`:
```typescript
// Test match accuracy on misspellings
const testCases = [
  { input: 'Dolo 650', expected: 'paracetamol' },
  { input: 'Metformn', expected: 'metformin' },
  { input: 'Pantop', expected: 'pantoprazole' },
  { input: 'Asprin', expected: 'aspirin' },
  { input: 'Unknownab', expected: null },
];

function evalMatchAccuracy() {
  let correct = 0;
  testCases.forEach(tc => {
    const resolved = resolveDrug(tc.input, drugs);
    if (resolved.generic === tc.expected) correct++;
  });
  console.log(`Match accuracy: ${correct}/${testCases.length} = ${(correct / testCases.length * 100).toFixed(1)}%`);
}

// Test recall on serious issues
const seriousCases = [
  { medicines: ['warfarin', 'aspirin'], expectedAlert: 'interaction' },
  { medicines: ['metformin'], eGFR: 20, expectedAlert: 'renal' },
  { medicines: ['ibuprofen', 'naproxen'], expectedAlert: 'duplicate' },
];

function evalRecall() {
  let detected = 0;
  seriousCases.forEach(tc => {
    const alerts = checkPatient({ age: 50, weight: 70, eGFR: tc.eGFR, pregnant: false }, tc.medicines, drugs, interactions);
    if (alerts.some(a => a.type === tc.expectedAlert)) detected++;
  });
  console.log(`Recall on serious issues: ${detected}/${seriousCases.length}`);
}
```

Record results in `docs/RESULTS.md`:
```
## Medicine Safety Match Accuracy
- Exact matches: 100%
- One-letter misspellings: 95%
- Unrecognized drugs: correctly reported as unresolved

## Serious Issue Recall
- Warfarin + Aspirin: Detected
- Metformin with low eGFR: Detected
- Duplicate NSAIDs: Detected
```

**Warning in Docs:**
Add to `docs/DECISIONS.md`:
> **Medicine Safety Reference Data:**
> The included drug and interaction tables are DEMO DATA based on widely recognized pharmacology references. They are NOT comprehensive and NOT clinical advice. Production deployment requires:
> 1. Authoritative drug reference supplied by hospital pharmacy or regulators
> 2. Interaction database from FDA, MHRA, or equivalent
> 3. Regular updates as new medicines and interactions are discovered
> 4. Clinical validation by a pharmacist

**Testing:**
- Typo "Pantop" resolves to "pantoprazole" with confidence score
- Unknown medicine "Xyzabc" is listed as unresolved
- Warfarin + Aspirin triggers major interaction alert
- Metformin with eGFR 25 triggers renal dose alert
- Low-severity alerts hidden by default
- Disclaimer visible on every screen
- Match accuracy recorded in docs

---

### 3.7 P17: Medication Adherence

**Purpose:** Schedule medicines, remind patients, log intake, alert caregivers, show insights.

**Technology:**
- Reminders: Browser Notification API + in-app banners
- Storage: Firestore for medicines and dose events
- Insights: Rule-based pattern detection

**Data Model:**

```typescript
interface Medicine {
  id: string;
  patientId: string;
  name: string;
  dose: string;
  times: string[]; // ['morning', 'afternoon', 'evening', 'night']
  startDate: string;
  endDate: string;
  withFood: 'with' | 'without' | 'either';
  photoUrl?: string;
  active: boolean;
}

interface DoseEvent {
  id: string;
  medicineId: string;
  patientId: string;
  dueTime: Timestamp;
  takenTime?: Timestamp;
  status: 'scheduled' | 'taken' | 'skipped' | 'missed';
  source: 'manual' | 'pillbox'; // pillbox = smart pillbox simulator
}

interface AdherenceInsight {
  patientId: string;
  weeklyAdherence: number; // percentage
  bestTimeOfDay: string;
  mostMissedMedicine: string;
  trend: 'improving' | 'stable' | 'declining';
  tip: string;
}
```

**Screens:**

1. **Today View (Patient)**
   - Date banner
   - Progress ring: "4 of 6 doses taken today"
   - Next dose countdown: "Next dose in 1 hour 23 minutes"
   - Timeline:
     ```
     Morning (8:00 AM)
     ✓ Paracetamol 500mg — Taken at 8:15 AM
     ✓ Metformin 500mg — Taken at 8:15 AM
     
     Afternoon (2:00 PM)
     ⏰ Paracetamol 500mg — Due in 1h 23m
        [Take]  [Skip]
     
     Evening (6:00 PM)
     Paracetamol 500mg
     
     Night (10:00 PM)
     Paracetamol 500mg
     Metformin 500mg
     ```
   - Each dose:
     - Medicine name, dose
     - Time, status icon
     - Action buttons (Take, Skip) for due/upcoming doses
     - "With food" reminder if applicable

2. **Add Medicine (modal)**
   - Name (text input with autocomplete from common medicines)
   - Dose (text input)
   - Times (checkboxes: Morning, Afternoon, Evening, Night, Custom time)
   - Start date, End date (or "Ongoing")
   - With food? (dropdown: With, Without, Either)
   - Photo (file upload, optional)

3. **History Tab**
   - Calendar heat map:
     - Each day colored by adherence %: 0-50% red, 51-80% orange, 81-100% green
     - Click day → see that day's details
   - Weekly adherence chart (line chart, last 4 weeks)

4. **Insights Tab**
   - Three cards:
     - **Best time of day:** "You take medicines most reliably in the morning"
     - **Most missed:** "Paracetamol evening dose missed 3 times this week"
     - **Trend:** "Your adherence is improving: 78% last week → 85% this week"
   - Tip (plain language):
     - "Try setting a phone alarm for evening doses"
     - "Keep evening medicines visible on your bedside table"

5. **Caregiver View** (`/app/medicines/caregiver`)
   - List of linked patients
   - Each patient card:
     - Name, photo
     - Today's status: "5 of 6 taken" (progress ring)
     - Missed doses highlighted in red
     - Last dose time
     - Call button
   - Filter: Show only patients with missed doses

6. **Pillbox Simulator (demo)**
   - Visual: Row of compartments (Morning, Afternoon, Evening, Night)
   - Each compartment: a lid that opens when clicked
   - On open: automatically logs the dose as "taken" with source='pillbox'
   - Use case: demonstrate IoT integration concept

**Schedule Generator:**

```typescript
function generateDoseSchedule(medicine: Medicine, startDate: Date, endDate: Date): DoseEvent[] {
  const events: DoseEvent[] = [];
  const timeMap = {
    morning: '08:00',
    afternoon: '14:00',
    evening: '18:00',
    night: '22:00',
  };
  
  let currentDate = new Date(startDate);
  while (currentDate <= endDate) {
    medicine.times.forEach(timeSlot => {
      const dueTime = new Date(currentDate);
      const [hours, minutes] = timeMap[timeSlot as keyof typeof timeMap].split(':');
      dueTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
      
      events.push({
        id: `${medicine.id}_${dueTime.toISOString()}`,
        medicineId: medicine.id,
        patientId: medicine.patientId,
        dueTime: Timestamp.fromDate(dueTime),
        status: 'scheduled',
        source: 'manual',
      });
    });
    
    currentDate.setDate(currentDate.getDate() + 1);
  }
  
  return events;
}
```

**Reminders:**

```typescript
function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

function scheduleReminder(doseEvent: DoseEvent, medicineName: string) {
  const now = Date.now();
  const dueTime = doseEvent.dueTime.toMillis();
  const timeUntilDue = dueTime - now;
  
  if (timeUntilDue > 0 && timeUntilDue < 24 * 60 * 60 * 1000) { // within 24 hours
    setTimeout(() => {
      if (Notification.permission === 'granted') {
        new Notification('Medicine reminder', {
          body: `Time to take ${medicineName}`,
          icon: '/icon-pill.png',
          tag: doseEvent.id,
        });
      } else {
        // In-app banner
        showInAppBanner(`Time to take ${medicineName}`);
      }
    }, timeUntilDue);
  }
}
```

**Status Rules:**

```typescript
function updateDoseStatus(doseEvent: DoseEvent): 'on_time' | 'late' | 'missed' {
  if (doseEvent.status !== 'taken') return 'scheduled';
  
  const dueTime = doseEvent.dueTime.toMillis();
  const takenTime = doseEvent.takenTime!.toMillis();
  const diff = takenTime - dueTime;
  
  if (Math.abs(diff) <= 60 * 60 * 1000) { // within 60 minutes
    return 'on_time';
  } else if (diff > 60 * 60 * 1000 && diff < 3 * 60 * 60 * 1000) { // 1-3 hours late
    return 'late';
  } else {
    return 'missed';
  }
}

function detectMissedDoses() {
  const now = Date.now();
  
  doseEvents.forEach(event => {
    if (event.status === 'scheduled') {
      const dueTime = event.dueTime.toMillis();
      if (now - dueTime > 3 * 60 * 60 * 1000) { // 3 hours past due
        event.status = 'missed';
        
        // Create caregiver alert
        createCaregiverAlert(event.patientId, event.medicineId);
      }
    }
  });
}
```

**Insights Engine:**

```typescript
function computeInsights(patientId: string, doseEvents: DoseEvent[]): AdherenceInsight {
  const last7Days = doseEvents.filter(e => 
    e.dueTime.toMillis() > Date.now() - 7 * 24 * 60 * 60 * 1000
  );
  
  const totalDoses = last7Days.length;
  const takenDoses = last7Days.filter(e => e.status === 'taken').length;
  const weeklyAdherence = totalDoses > 0 ? (takenDoses / totalDoses) * 100 : 0;
  
  // Best time of day
  const timeSlots = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  last7Days.forEach(e => {
    if (e.status === 'taken') {
      const hour = e.takenTime!.toDate().getHours();
      if (hour < 12) timeSlots.morning++;
      else if (hour < 17) timeSlots.afternoon++;
      else if (hour < 21) timeSlots.evening++;
      else timeSlots.night++;
    }
  });
  const bestTimeOfDay = Object.keys(timeSlots).reduce((a, b) => 
    timeSlots[a as keyof typeof timeSlots] > timeSlots[b as keyof typeof timeSlots] ? a : b
  );
  
  // Most missed medicine
  const missedCounts: Record<string, number> = {};
  last7Days.filter(e => e.status === 'missed').forEach(e => {
    missedCounts[e.medicineId] = (missedCounts[e.medicineId] || 0) + 1;
  });
  const mostMissedMedicine = Object.keys(missedCounts).sort((a, b) => missedCounts[b] - missedCounts[a])[0];
  
  // Trend
  const previousWeekAdherence = computeAdherence(patientId, 14, 7); // days 7-14 ago
  const trend = weeklyAdherence > previousWeekAdherence + 5 ? 'improving' :
                weeklyAdherence < previousWeekAdherence - 5 ? 'declining' : 'stable';
  
  // Tip
  const tip = generateTip(bestTimeOfDay, mostMissedMedicine, trend);
  
  return {
    patientId,
    weeklyAdherence,
    bestTimeOfDay,
    mostMissedMedicine,
    trend,
    tip,
  };
}

function generateTip(bestTime: string, mostMissed: string, trend: string): string {
  if (trend === 'declining') {
    return 'Try setting a phone alarm for each dose time';
  } else if (mostMissed) {
    return `Keep ${mostMissed} visible in a place you see often`;
  } else if (bestTime === 'morning') {
    return 'You're doing great with morning doses! Keep it up.';
  }
  return 'Great job staying on track with your medicines!';
}
```

**Caregiver Alerts:**

```typescript
interface CaregiverAlert {
  id: string;
  caregiverId: string;
  patientId: string;
  type: 'missed_dose';
  medicineId: string;
  timestamp: Timestamp;
  acknowledged: boolean;
}

function createCaregiverAlert(patientId: string, medicineId: string) {
  // Find linked caregivers
  const caregivers = getCaregivers(patientId);
  
  caregivers.forEach(caregiver => {
    // Check if alert already exists for this medicine today
    const existingAlert = getAlerts(caregiver.id).find(a => 
      a.patientId === patientId &&
      a.medicineId === medicineId &&
      a.timestamp.toDate().toDateString() === new Date().toDateString()
    );
    
    if (!existingAlert) {
      const alert: CaregiverAlert = {
        id: generateId(),
        caregiverId: caregiver.id,
        patientId,
        type: 'missed_dose',
        medicineId,
        timestamp: Timestamp.now(),
        acknowledged: false,
      };
      
      saveAlert(alert);
    }
  });
}
```

**Gemini Summary (optional):**

```typescript
async function generateWeeklySummary(insights: AdherenceInsight, language: string): Promise<string> {
  const prompt = `Write a friendly weekly medicine summary for a patient in ${language === 'te' ? 'Telugu' : language === 'hi' ? 'Hindi' : 'English'}. 
  
  Facts:
  - Adherence: ${insights.weeklyAdherence.toFixed(0)}%
  - Best time: ${insights.bestTimeOfDay}
  - Trend: ${insights.trend}
  
  Write 2-3 short sentences. Be encouraging. Do not give medical advice or change doses.`;
  
  const summary = await callGeminiProxy(prompt, { temperature: 0.7 });
  return summary;
}
```

**Role Rules:**
- Caregivers see only adherence data, not clinical notes or diagnoses
- Caregivers can view linked patients only
- Patients can link/unlink caregivers from settings

**Testing:**
- Dose marked taken within 60 min of due time → status = 'on_time'
- Dose taken 2 hours late → status = 'late'
- Dose not taken 3 hours after due → status = 'missed'
- Missed dose creates exactly one caregiver alert (no duplicates)
- Caregiver sees only their linked patients
- Pillbox simulator logs dose correctly
- Insights change when seeded data changes

---

**(Continuing with remaining modules P18-P24 in next response due to length...)**

### 3.8 P18: Village Health Companion (Offline PWA)

**Principle:** Retrieval over generation. Return exact protocol text with citations. Cannot invent what it was never given.

**Purpose:** Answer protocol questions offline, detect danger signs, plan visits, refuse out-of-scope questions.

**Technology:**
- PWA: vite-plugin-pwa with workbox
- Search: MiniSearch or Lunr.js (small, client-side)
- Storage: IndexedDB for protocols and household register
- Offline: Service worker caches app, data, and assets

**Data Model:**

```typescript
interface ProtocolSection {
  id: string;
  document: string; // e.g., "Antenatal Care Guidelines"
  section: string; // e.g., "Danger signs in pregnancy"
  content: string; // actual protocol text
  keywords: string[];
}

interface DangerSign {
  phrase: string; // e.g., "bleeding in third trimester"
  transliterations: string[]; // e.g., ["bleeding", "blood", "rakta"]
  action: string; // "Refer immediately"
  category: 'pregnancy' | 'child' | 'general';
}

interface HouseholdVisit {
  id: string;
  householdId: string;
  dueDate: string;
  type: 'antenatal' | 'immunization' | 'hypertension' | 'diabetes';
  priority: number; // 1-5, computed
  completed: boolean;
  notes?: string;
}
```

**Screens:**

1. **Layout**
   - Header:
     - Online/Offline pill (green online, red offline)
     - Last synced: "10 minutes ago"
   - Search bar with microphone icon (voice input)
   - Bottom tabs: Search, Visits, Settings

2. **Search Tab**
   - Search bar placeholder: "Ask a protocol question"
   - Recent searches (chips)
   - Answer card (when search performed):
     ```
     ✓ Protocol Answer
     
     [Exact protocol text, 2-3 sentences]
     
     📄 Source: Antenatal Care Guidelines, Section 3.2
     ```
   - If no answer: "I could not find this in the protocols. Please contact the doctor."

3. **Danger Sign Bar** (overlays screen when detected)
   ```
   🚨 DANGER SIGN DETECTED
   
   "Bleeding in third trimester"
   
   REFER IMMEDIATELY
   
   [Create referral SMS]  [Dismiss]
   ```

4. **Refusal Card** (for out-of-scope questions)
   ```
   ⚠️ I cannot give medicine doses or diagnose conditions.
   
   Please contact:
   - Dr. Sharma: 9876543210
   - PHC: 9876543211
   
   [Call]
   ```

5. **Visits Tab**
   - Today's date banner
   - List of households sorted by priority
   - Each card:
     - Household name, address
     - Due items: "Antenatal visit (2nd trimester), BP check"
     - Priority badge (High, Medium, Low)
     - Checkbox (mark completed)
     - Expand for details

6. **Settings Tab**
   - Sync now button (when online)
   - Last synced timestamp
   - Clear cache button
   - App version
   - Storage used

**PWA Setup:**

`vite.config.ts`:
```typescript
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Village Health Companion',
        short_name: 'VHC',
        description: 'Offline health protocol companion for village health workers',
        theme_color: '#0B5FA5',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
});
```

**Retrieval System:**

```typescript
import MiniSearch from 'minisearch';

async function loadProtocols(): Promise<ProtocolSection[]> {
  const response = await fetch('/data/protocols.json');
  return response.json();
}

function buildSearchIndex(protocols: ProtocolSection[]): MiniSearch {
  const miniSearch = new MiniSearch({
    fields: ['content', 'keywords', 'section'],
    storeFields: ['document', 'section', 'content'],
    searchOptions: {
      boost: { section: 2, keywords: 1.5 },
      fuzzy: 0.2,
    },
  });
  
  miniSearch.addAll(protocols);
  return miniSearch;
}

function search(query: string, index: MiniSearch): ProtocolSection | null {
  const results = index.search(query, { prefix: true });
  
  if (results.length > 0) {
    return results[0] as unknown as ProtocolSection;
  }
  
  return null;
}
```

**Danger Sign Detection:**

```typescript
const dangerSigns: DangerSign[] = [
  {
    phrase: 'bleeding in third trimester',
    transliterations: ['bleeding', 'blood', 'rakta', 'rakta srava'],
    action: 'Refer immediately to hospital',
    category: 'pregnancy',
  },
  {
    phrase: 'convulsions',
    transliterations: ['convulsion', 'fits', 'seizure', 'musugu'],
    action: 'Refer immediately',
    category: 'general',
  },
  {
    phrase: 'unconscious child',
    transliterations: ['unconscious', 'not responding', 'unresponsive', 'manasu leni'],
    action: 'Refer immediately',
    category: 'child',
  },
  {
    phrase: 'severe breathlessness',
    transliterations: ['breathless', 'difficulty breathing', 'gasping', 'uchvaasa kastam'],
    action: 'Refer immediately',
    category: 'general',
  },
  {
    phrase: 'newborn not feeding',
    transliterations: ['not feeding', 'not sucking', 'paalu taagadam ledu'],
    action: 'Refer to hospital',
    category: 'child',
  },
  // ... more danger signs
];

function detectDangerSign(query: string): DangerSign | null {
  const normalizedQuery = query.toLowerCase();
  
  for (const sign of dangerSigns) {
    for (const trans of sign.transliterations) {
      if (normalizedQuery.includes(trans.toLowerCase())) {
        return sign;
      }
    }
  }
  
  return null;
}

function handleQuery(query: string, index: MiniSearch): QueryResult {
  // 1. Check for danger signs FIRST
  const dangerSign = detectDangerSign(query);
  if (dangerSign) {
    return {
      type: 'danger',
      dangerSign,
    };
  }
  
  // 2. Check if out of scope (asking for doses, diagnosis)
  if (isOutOfScope(query)) {
    return {
      type: 'refusal',
      message: 'I cannot give medicine doses or diagnose conditions. Please contact the doctor.',
    };
  }
  
  // 3. Search protocols
  const result = search(query, index);
  if (result) {
    return {
      type: 'answer',
      protocol: result,
    };
  }
  
  // 4. Not found
  return {
    type: 'not_found',
    message: 'I could not find this in the protocols. Please contact the doctor.',
  };
}

function isOutOfScope(query: string): boolean {
  const outOfScopePatterns = [
    /how much|dose of|dosage/i,
    /diagnose|what (disease|condition)/i,
    /prescription|prescribe/i,
  ];
  
  return outOfScopePatterns.some(pattern => pattern.test(query));
}
```

**Visit Planning:**

```typescript
interface Household {
  id: string;
  name: string;
  address: string;
  members: HouseholdMember[];
}

interface HouseholdMember {
  name: string;
  age: number;
  sex: 'M' | 'F';
  conditions: string[]; // e.g., ['hypertension', 'diabetes']
  pregnant?: boolean;
  gestationWeeks?: number;
  lastVisit?: string;
}

function computePriority(household: Household, today: Date): number {
  let priority = 0;
  
  household.members.forEach(member => {
    // Pregnancy priority
    if (member.pregnant) {
      if (member.gestationWeeks! > 36) priority += 5; // third trimester
      else if (member.gestationWeeks! > 28) priority += 3;
      else priority += 2;
    }
    
    // Child immunization
    if (member.age < 2) priority += 3;
    
    // Chronic conditions
    if (member.conditions.includes('hypertension') || member.conditions.includes('diabetes')) {
      const daysSinceLastVisit = member.lastVisit 
        ? Math.floor((today.getTime() - new Date(member.lastVisit).getTime()) / (24 * 60 * 60 * 1000))
        : 999;
      
      if (daysSinceLastVisit > 30) priority += 2;
    }
  });
  
  return priority;
}

function generateVisitList(households: Household[], today: Date): HouseholdVisit[] {
  return households
    .map(h => {
      const priority = computePriority(h, today);
      const dueItems: string[] = [];
      
      h.members.forEach(m => {
        if (m.pregnant) dueItems.push(`Antenatal visit (${Math.floor(m.gestationWeeks! / 4)}th month)`);
        if (m.age < 2) dueItems.push('Immunization check');
        if (m.conditions.includes('hypertension')) dueItems.push('BP check');
        if (m.conditions.includes('diabetes')) dueItems.push('Blood sugar check');
      });
      
      return {
        id: h.id,
        householdId: h.id,
        householdName: h.name,
        address: h.address,
        dueDate: today.toISOString().split('T')[0],
        type: dueItems[0] as any, // primary type
        dueItems,
        priority,
        completed: false,
      };
    })
    .sort((a, b) => b.priority - a.priority);
}
```

**Referral SMS:**

```typescript
interface ReferralSMS {
  id: string;
  patientName: string;
  age: number;
  sex: string;
  dangerSign: string;
  vitals?: string; // e.g., "BP 160/100"
  location: string;
  timestamp: Date;
  sent: boolean;
}

function composeReferralSMS(referral: ReferralSMS): string {
  return `REFERRAL: ${referral.patientName}, ${referral.sex}/${referral.age}y, ${referral.dangerSign}${referral.vitals ? `, ${referral.vitals}` : ''}, at ${referral.location}. - VHW`;
}

async function queueReferralSMS(referral: ReferralSMS) {
  // Store in IndexedDB
  await db.referrals.add(referral);
  
  // If online, send immediately
  if (navigator.onLine) {
    sendReferralSMS(referral);
  }
}

function sendReferralSMS(referral: ReferralSMS) {
  const message = composeReferralSMS(referral);
  const phone = '9876543210'; // hospital phone
  
  // Open SMS composer
  window.location.href = `sms:${phone}?body=${encodeURIComponent(message)}`;
  
  // Mark as sent
  referral.sent = true;
  db.referrals.update(referral.id, referral);
}

// Listen for online event
window.addEventListener('online', async () => {
  const pendingReferrals = await db.referrals.where('sent').equals(false).toArray();
  pendingReferrals.forEach(sendReferralSMS);
});
```

**Offline Test:**
```typescript
// Test file: tests/offline.test.ts
describe('Offline functionality', () => {
  it('loads app with network off', async () => {
    // Simulate offline
    Object.defineProperty(navigator, 'onLine', { value: false, writable: true });
    
    // Load app
    render(<App />);
    
    // Check offline indicator
    expect(screen.getByText(/offline/i)).toBeInTheDocument();
    
    // Check protocols loaded from cache
    const protocols = await loadProtocols();
    expect(protocols.length).toBeGreaterThan(0);
  });
  
  it('detects all danger signs', () => {
    const testPhrases = [
      'Patient has bleeding',
      'Convulsions started',
      'Child is unconscious',
      'Severe breathlessness',
      'Baby not feeding',
    ];
    
    testPhrases.forEach(phrase => {
      const result = detectDangerSign(phrase);
      expect(result).not.toBeNull();
    });
  });
});
```

**Footprint Measurement:**

```typescript
// scripts/measure_footprint.ts
function measureFootprint() {
  // Bundle size
  const bundleSize = fs.statSync('dist/assets/index.js').size;
  
  // Memory (approximate)
  const protocols = JSON.parse(fs.readFileSync('public/data/protocols.json', 'utf-8'));
  const households = JSON.parse(fs.readFileSync('public/data/households.json', 'utf-8'));
  const memoryEstimate = JSON.stringify(protocols).length + JSON.stringify(households).length;
  
  // Response time (simulate)
  const start = Date.now();
  const index = buildSearchIndex(protocols);
  search('fever in child', index);
  const responseTime = Date.now() - start;
  
  const report = `
# Footprint Report

- Bundle size: ${(bundleSize / 1024).toFixed(2)} KB
- Memory estimate: ${(memoryEstimate / 1024).toFixed(2)} KB
- Average query response time: ${responseTime} ms
- Tested on: ${os.cpus()[0].model}
  `;
  
  fs.writeFileSync('docs/FOOTPRINT.md', report);
  console.log(report);
}
```

**Testing:**
- App loads with network off after first visit
- All danger phrases in test file are detected (100% recall)
- Out-of-scope dose question is refused
- Visit list priority makes sense (pregnancy > child > chronic)
- Footprint numbers recorded in docs/FOOTPRINT.md

---

### 3.9 P19: Analytics & Wait-Time Simulation

**Purpose:** Operational impact metrics, before/after wait-time comparison with smart triage vs. FCFS.

**Technology:**
- Charts: Recharts
- Simulation: TypeScript port of Python simulation (also provide Python version)
- Data: Actual triage log if available, or Poisson arrival process

**Data Model:**

```typescript
interface AnalyticsKPI {
  patientsToday: number;
  avgTriageTime: number; // seconds
  abstentionRate: number; // percentage
  emergencyRecall: number; // count
  overrideRate: number; // percentage
}

interface WaitTimeSimResult {
  policy: 'fcfs' | 'smart_triage';
  medianWait: { L1: number; L2: number; L3: number; L4: number; L5: number };
  p90Wait: { L1: number; L2: number; L3: number; L4: number; L5: number };
  throughput: number; // patients per hour
}
```

**Screens:**

1. **KPI Strip (top)**
   - Patients today: 847
   - Avg triage time: 42s
   - Abstention rate: 2.3%
   - Emergency recalls: 1 (badge, red if > 0)
   - Overrides: 8.1%

2. **Charts Section**
   - **Arrivals by Hour** (line chart)
     - X-axis: Hour (0-23)
     - Y-axis: Patient count
     - Line shows actual arrivals from today's log
   
   - **Triage Levels** (bar chart)
     - X-axis: Level (L1-L5)
     - Y-axis: Count
     - Bars colored by triage colors
   
   - **Wait Time Comparison** (grouped bar chart)
     - X-axis: Triage level (L1-L5)
     - Y-axis: Median wait time (minutes)
     - Two bars per level: FCFS (gray), Smart Triage (blue)
     - Title: "Median wait by level"

3. **Simulation Controls**
   - Number of doctors: Slider (1-4), default 2
   - Arrival rate: Slider (Low, Normal, High), default Normal
   - Run simulation button
   - Loading spinner during simulation

4. **Model Monitor Panel**
   - **Calibration Curve** (scatter plot)
     - X-axis: Predicted risk (binned)
     - Y-axis: Observed rate
     - Diagonal line = perfect calibration
   - **Override Reasons Table**
     | Reason | Count | % |
     |--------|-------|---|
     | Clinical judgment | 42 | 51% |
     | Patient request | 18 | 22% |
     | Missing info | 15 | 18% |
     | Other | 8 | 9% |

5. **Assumptions Footnote**
   ```
   Simulation assumptions:
   - Consultation time: L1 20min, L2 15min, L3 12min, L4 10min, L5 8min (normal distributions)
   - Arrival pattern: 800 patients/day with peaks at 10 AM and 3 PM
   - Age-based priority boost: Level 4-5 patients waiting >90 min move up
   - Single queue with 2 doctors (adjustable)
   ```

**Simulation (TypeScript):**

```typescript
interface Patient {
  id: number;
  arrivalTime: number; // minutes from start
  triageLevel: 1 | 2 | 3 | 4 | 5;
  age: number;
  consultationTime: number; // minutes, sampled from distribution
}

interface SimulationConfig {
  numDoctors: number;
  arrivalRate: 'low' | 'normal' | 'high';
  duration: number; // simulation duration in minutes (e.g., 720 = 12 hours)
}

function generateArrivals(config: SimulationConfig): Patient[] {
  const patients: Patient[] = [];
  const totalPatients = config.arrivalRate === 'low' ? 400 : 
                        config.arrivalRate === 'high' ? 1200 : 800;
  
  // Poisson process with peaks at 10 AM (600 min) and 3 PM (900 min)
  for (let i = 0; i < totalPatients; i++) {
    const baseArrival = Math.random() * config.duration;
    // Add peak bias
    const peakBias = Math.random() < 0.6 ? (Math.random() < 0.5 ? 600 : 900) : 0;
    const arrivalTime = peakBias > 0 
      ? Math.max(0, Math.min(config.duration, peakBias + (Math.random() - 0.5) * 120))
      : baseArrival;
    
    // Sample triage level (realistic distribution)
    const levelProbs = [0.05, 0.15, 0.30, 0.35, 0.15]; // L1-L5
    const level = sampleFromDistribution(levelProbs) + 1 as 1 | 2 | 3 | 4 | 5;
    
    // Sample consultation time
    const consultTimeMeans = { 1: 20, 2: 15, 3: 12, 4: 10, 5: 8 };
    const consultTime = Math.max(5, normalRandom(consultTimeMeans[level], 3));
    
    patients.push({
      id: i,
      arrivalTime,
      triageLevel: level,
      age: Math.random() * 80,
      consultationTime: consultTime,
    });
  }
  
  return patients.sort((a, b) => a.arrivalTime - b.arrivalTime);
}

function simulateFCFS(patients: Patient[], numDoctors: number): WaitTimeSimResult {
  const doctorFreeAt = new Array(numDoctors).fill(0);
  const waitTimes: Record<number, number[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  
  patients.forEach(patient => {
    // Find earliest available doctor
    const earliestFree = Math.min(...doctorFreeAt);
    const doctorIndex = doctorFreeAt.indexOf(earliestFree);
    
    const startTime = Math.max(patient.arrivalTime, earliestFree);
    const waitTime = startTime - patient.arrivalTime;
    
    waitTimes[patient.triageLevel].push(waitTime);
    
    // Update doctor availability
    doctorFreeAt[doctorIndex] = startTime + patient.consultationTime;
  });
  
  return {
    policy: 'fcfs',
    medianWait: computeMedians(waitTimes),
    p90Wait: computePercentiles(waitTimes, 0.9),
    throughput: patients.length / (Math.max(...doctorFreeAt) / 60),
  };
}

function simulateSmartTriage(patients: Patient[], numDoctors: number): WaitTimeSimResult {
  const doctorFreeAt = new Array(numDoctors).fill(0);
  const waitTimes: Record<number, number[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  
  // Priority queue
  const queue: Array<Patient & { waitingSince: number }> = [];
  let currentTime = 0;
  let patientIndex = 0;
  
  while (patientIndex < patients.length || queue.length > 0) {
    // Add arriving patients to queue
    while (patientIndex < patients.length && patients[patientIndex].arrivalTime <= currentTime) {
      queue.push({ ...patients[patientIndex], waitingSince: patients[patientIndex].arrivalTime });
      patientIndex++;
    }
    
    // Find available doctor
    const doctorIndex = doctorFreeAt.findIndex(t => t <= currentTime);
    
    if (doctorIndex >= 0 && queue.length > 0) {
      // Sort queue by priority
      queue.sort((a, b) => {
        // Priority boost for long waits
        const aWaitTime = currentTime - a.waitingSince;
        const bWaitTime = currentTime - b.waitingSince;
        const aBoost = (a.triageLevel >= 4 && aWaitTime > 90) ? -2 : 0;
        const bBoost = (b.triageLevel >= 4 && bWaitTime > 90) ? -2 : 0;
        
        return (a.triageLevel + aBoost) - (b.triageLevel + bBoost);
      });
      
      const patient = queue.shift()!;
      const waitTime = currentTime - patient.arrivalTime;
      waitTimes[patient.triageLevel].push(waitTime);
      
      doctorFreeAt[doctorIndex] = currentTime + patient.consultationTime;
    }
    
    // Advance time
    currentTime = Math.min(
      patientIndex < patients.length ? patients[patientIndex].arrivalTime : Infinity,
      Math.min(...doctorFreeAt)
    );
  }
  
  return {
    policy: 'smart_triage',
    medianWait: computeMedians(waitTimes),
    p90Wait: computePercentiles(waitTimes, 0.9),
    throughput: patients.length / (Math.max(...doctorFreeAt) / 60),
  };
}

function computeMedians(waitTimes: Record<number, number[]>): any {
  const result: any = {};
  Object.keys(waitTimes).forEach(level => {
    const sorted = waitTimes[+level].sort((a, b) => a - b);
    result[`L${level}`] = sorted[Math.floor(sorted.length / 2)] || 0;
  });
  return result;
}

function computePercentiles(waitTimes: Record<number, number[]>, percentile: number): any {
  const result: any = {};
  Object.keys(waitTimes).forEach(level => {
    const sorted = waitTimes[+level].sort((a, b) => a - b);
    result[`L${level}`] = sorted[Math.floor(sorted.length * percentile)] || 0;
  });
  return result;
}

// Utility functions
function sampleFromDistribution(probs: number[]): number {
  const r = Math.random();
  let cumulative = 0;
  for (let i = 0; i < probs.length; i++) {
    cumulative += probs[i];
    if (r < cumulative) return i;
  }
  return probs.length - 1;
}

function normalRandom(mean: number, std: number): number {
  // Box-Muller transform
  const u1 = Math.random();
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * std;
}
```

**Python Version** (`scripts/simulate_waits.py`):
```python
import numpy as np
import json

def simulate_fcfs(patients, num_doctors):
    doctor_free_at = [0] * num_doctors
    wait_times = {1: [], 2: [], 3: [], 4: [], 5: []}
    
    for patient in patients:
        earliest_free = min(doctor_free_at)
        doctor_index = doctor_free_at.index(earliest_free)
        
        start_time = max(patient['arrival_time'], earliest_free)
        wait_time = start_time - patient['arrival_time']
        
        wait_times[patient['triage_level']].append(wait_time)
        doctor_free_at[doctor_index] = start_time + patient['consultation_time']
    
    return {
        'policy': 'fcfs',
        'median_wait': {f'L{k}': np.median(v) if v else 0 for k, v in wait_times.items()},
        'p90_wait': {f'L{k}': np.percentile(v, 90) if v else 0 for k, v in wait_times.items()},
        'throughput': len(patients) / (max(doctor_free_at) / 60)
    }

# ... similar for smart_triage
```

**Chart Components:**

```tsx
function WaitTimeComparisonChart({ fcfsResults, smartTriageResults }: Props) {
  const data = ['L1', 'L2', 'L3', 'L4', 'L5'].map(level => ({
    level,
    fcfs: fcfsResults.medianWait[level],
    smartTriage: smartTriageResults.medianWait[level],
  }));
  
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="level" />
        <YAxis label={{ value: 'Wait time (minutes)', angle: -90 }} />
        <Tooltip />
        <Legend />
        <Bar dataKey="fcfs" fill="#9CA3AF" name="First-come-first-served" />
        <Bar dataKey="smartTriage" fill="#0B5FA5" name="Smart Triage" />
      </BarChart>
    </ResponsiveContainer>
  );
}
```

**Testing:**
- Level 1 and 2 median waits drop significantly in smart triage vs. FCFS
- Level 5 waits do not explode (priority boost prevents starvation)
- Assumptions are displayed on page
- Slider changes update the chart
- Simulation completes in <2 seconds

---

### 3.10 P20: Admin Dashboard

**Purpose:** User management, audit log, model monitoring.

**Technology:**
- Role checks: Firebase Auth custom claims
- Audit log: Firestore append-only collection
- Model monitor: Precomputed metrics, drift detection

**Data Model:**

```typescript
interface User {
  uid: string;
  email: string;
  role: 'admin' | 'doctor' | 'nurse' | 'coordinator' | 'patient' | 'caregiver';
  displayName: string;
  disabled: boolean;
  createdAt: Timestamp;
  lastLogin?: Timestamp;
}

interface AuditEntry {
  id: string;
  timestamp: Timestamp;
  actor: string; // uid or email
  action: string; // e.g., 'role_changed', 'patient_discharged', 'override_triage'
  target?: string; // affected resource (user id, patient id)
  details: Record<string, any>;
  ipAddress?: string;
}

interface ModelMonitor {
  assessmentCount: number;
  overridesByDirection: {
    moreUrgent: number;
    lessUrgent: number;
  };
  abstentionRate: number;
  driftWarning: boolean;
  weeklyL12Share: number; // current week
  baselineL12Share: number; // baseline
}
```

**Screens:**

1. **Tab 1: Users**
   - Search bar (by email or name)
   - Create user button (opens modal)
   - User table:
     | Email | Name | Role | Status | Last Login | Actions |
     |-------|------|------|--------|------------|---------|
     | doctor@governmenthospital.example | Dr. Smith | Doctor | Active | 2h ago | Edit, Disable |
     | nurse@governmenthospital.example | Nurse Jane | Nurse | Active | 1d ago | Edit, Disable |
   - Actions: Edit role, Disable/Enable, View audit

2. **Create/Edit User Modal**
   - Email (text input)
   - Display name (text input)
   - Role (dropdown: Admin, Doctor, Nurse, Coordinator, Patient, Caregiver)
   - Save button
   - On save: write audit entry

3. **Tab 2: Audit Log**
   - Filters:
     - Actor (dropdown)
     - Action type (dropdown: All, Role change, Triage override, Patient action, System)
     - Date range (date pickers)
   - Export CSV button
   - Audit table (paginated, 50 per page):
     | Timestamp | Actor | Action | Target | Details |
     |-----------|-------|--------|--------|---------|
     | 2025-01-15 10:23 | admin@governmenthospital.example | role_changed | doctor@governmenthospital.example | Nurse → Doctor |
     | 2025-01-15 09:45 | nurse@governmenthospital.example | override_triage | P12345 | L3 → L2 (clinical judgment) |
   - No edit or delete buttons exist
   - Read-only display

4. **Tab 3: Model Monitor**
   - KPI cards:
     - Assessments this week: 1,247
     - Overrides: 102 (8.2%)
       - More urgent: 68 (67%)
       - Less urgent: 34 (33%)
     - Abstention rate: 2.3%
   - Drift warning banner (if triggered):
     ```
     ⚠️ Drift Warning
     
     Level 1-2 share changed from 20% to 28% this week.
     Possible causes: outbreak, referral pattern change, or model drift.
     Review and retrain if needed.
     ```
   - Charts:
     - Override rate trend (line chart, last 8 weeks)
     - Abstention rate trend (line chart, last 8 weeks)

5. **Tab 4: Data Retention** (stretch)
   - Retention policy display (read-only):
     ```
     Current policy (demo):
     - Patient records: Retained indefinitely for demo
     - Audit logs: Retained indefinitely
     - Triage assessments: Retained 1 year
     
     Production policy must comply with local regulations.
     ```
   - Delete demo patient (button):
     - Patient ID input
     - Confirm checkbox: "I understand this permanently deletes all data for this patient"
     - Delete button (red, requires confirmation)

**Core Functions:**

```typescript
// Role management
async function changeUserRole(uid: string, newRole: string, adminUid: string) {
  // Update custom claims
  await updateUserClaims(uid, { role: newRole });
  
  // Write audit entry
  await createAuditEntry({
    actor: adminUid,
    action: 'role_changed',
    target: uid,
    details: { newRole },
  });
}

async function createAuditEntry(entry: Omit<AuditEntry, 'id' | 'timestamp'>) {
  await db.collection('audit_log').add({
    ...entry,
    timestamp: Timestamp.now(),
  });
}

// Audit log query
async function getAuditLog(filters: {
  actor?: string;
  action?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
}): Promise<AuditEntry[]> {
  let query = db.collection('audit_log').orderBy('timestamp', 'desc');
  
  if (filters.actor) query = query.where('actor', '==', filters.actor);
  if (filters.action) query = query.where('action', '==', filters.action);
  if (filters.startDate) query = query.where('timestamp', '>=', Timestamp.fromDate(filters.startDate));
  if (filters.endDate) query = query.where('timestamp', '<=', Timestamp.fromDate(filters.endDate));
  if (filters.limit) query = query.limit(filters.limit);
  
  const snapshot = await query.get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AuditEntry));
}

// Export audit log
function exportAuditCSV(entries: AuditEntry[]): string {
  const header = 'Timestamp,Actor,Action,Target,Details\n';
  const rows = entries.map(e => 
    `${e.timestamp.toDate().toISOString()},${e.actor},${e.action},${e.target || ''},${JSON.stringify(e.details)}`
  ).join('\n');
  return header + rows;
}

// Model monitor
async function computeModelMonitor(): Promise<ModelMonitor> {
  const thisWeek = getWeekRange(new Date());
  
  const assessments = await db.collection('triage_assessments')
    .where('timestamp', '>=', thisWeek.start)
    .where('timestamp', '<', thisWeek.end)
    .get();
  
  const overrides = assessments.docs.filter(d => d.data().overridden);
  const overridesByDirection = {
    moreUrgent: overrides.filter(d => d.data().originalLevel > d.data().finalLevel).length,
    lessUrgent: overrides.filter(d => d.data().originalLevel < d.data().finalLevel).length,
  };
  
  const abstentions = assessments.docs.filter(d => d.data().abstained).length;
  const abstentionRate = (abstentions / assessments.size) * 100;
  
  const l12Count = assessments.docs.filter(d => [1, 2].includes(d.data().finalLevel)).length;
  const weeklyL12Share = (l12Count / assessments.size) * 100;
  
  const baselineL12Share = 20; // from historical data
  const driftWarning = Math.abs(weeklyL12Share - baselineL12Share) > 5; // threshold
  
  return {
    assessmentCount: assessments.size,
    overridesByDirection,
    abstentionRate,
    driftWarning,
    weeklyL12Share,
    baselineL12Share,
  };
}
```

**Role Guard:**
```tsx
function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  
  if (loading) return <LoadingSpinner />;
  
  if (!user || user.role !== 'admin') {
    return <Navigate to="/403" />;
  }
  
  return <>{children}</>;
}
```

**Testing:**
- Non-admin cannot access /app/admin
- Changing a user's role creates an audit entry
- Audit log has no edit or delete buttons
- Attempting to modify audit entry via console fails (Firestore rules enforce append-only)
- Drift warning appears when L1-2 share changes by >5%

---

### 3.11 P21: About, Departments, Doctors, Contact

**Purpose:** Make the site look like a real hospital website.

**Rule:** No invented details for real hospital. Use DEMO placeholders clearly marked.

**Screens:**

1. **About Page** (`/about`)
   - Hero: Hospital name, tagline "Care that sees the most urgent first"
   - Mission section:
     - "Our mission is to provide timely, compassionate care by using smart triage to identify the most urgent cases first."
   - How Smart Triage Works (patient-friendly):
     - Step 1: Share your symptoms
     - Step 2: Our system identifies urgency
     - Step 3: Our medical staff reviews and decides your next step
     - Note: "The system is a decision support tool. A doctor or nurse always makes the final call."
   - Data Safety:
     - "Your data is encrypted and stored securely."
     - "We never share your personal information without your consent."
     - Link to Privacy Policy
   - Timeline (placeholders):
     - 2020: Hospital founded (DEMO DATE)
     - 2023: Smart Triage pilot (DEMO DATE)
     - 2025: Full system launch (DEMO DATE)

2. **Departments Page** (`/departments`)
   - Grid of department cards
   - Each card:
     - Department name
     - Icon (lucide-react)
     - One-line description
     - Number of doctors (DEMO)
     - View department button
   - Departments (DEMO):
     - General Medicine: "Primary care and common illnesses"
     - Pediatrics: "Children's health and development"
     - Cardiology: "Heart and vascular care"
     - Orthopedics: "Bones, joints, and muscles"
     - Gynecology: "Women's health and maternity"

3. **Department Detail Page** (`/departments/:id`)
   - Department name and description
   - Doctors in this department (cards with DEMO marker)
   - Services offered (list)
   - Book appointment button

4. **Doctors Page** (`/doctors`)
   - Search bar
   - Filters:
     - Department (dropdown)
     - Language spoken (checkboxes: English, Telugu, Hindi)
     - Available today (toggle)
   - Doctor cards:
     - Photo placeholder (generic silhouette)
     - Name: "Dr. [Name] (DEMO)"
     - Department
     - Languages
     - Next available: "Today, 2:30 PM"
     - Book appointment button

5. **Contact Page** (`/contact`)
   - Hospital address:
     ```
     Government Hospital (DEMO ADDRESS)
     Dundigal, Telangana
     [Exact address to be provided by hospital]
     ```
   - Phone: "DEMO PHONE: +91-XXXX-XXXXXX"
   - Email: "demo@governmenthospital.example"
   - Embedded map (OpenStreetMap with pin at Dundigal)
   - Opening hours:
     ```
     Emergency: 24/7
     OPD: Mon-Sat, 9 AM - 5 PM (DEMO HOURS)
     [Actual hours to be confirmed]
     ```
   - Contact form:
     - Name, Email, Phone, Message
     - Consent checkbox: "I agree to be contacted regarding my query"
     - Submit button
     - Success message: "Thank you. We will respond within 24 hours."
   - Feedback/Grievance link: "Have a complaint? Use our grievance redressal system" → `/grievance`

**Map Integration (OpenStreetMap):**
```tsx
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';

function HospitalMap() {
  const position: [number, number] = [17.5544, 78.3706]; // Dundigal coordinates
  
  return (
    <MapContainer center={position} zoom={15} style={{ height: '400px', width: '100%' }}>
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      <Marker position={position}>
        <Popup>Government Hospital, Dundigal</Popup>
      </Marker>
    </MapContainer>
  );
}
```

**Testing:**
- No fake real-person details (all marked DEMO)
- Contact form validates and shows success
- Map loads without paid API key
- Every department page has a Book button
- Book button links to /app/appointments

---

### 3.12 P22: FAQs

**Purpose:** Answer common questions patients and jury will ask.

**Technology:**
- Search: Client-side filter (Fuse.js or simple includes())
- Accordion: Accessible (keyboard nav, ARIA)
- Structured data: JSON-LD for SEO

**Data Model:**

```typescript
interface FAQ {
  id: string;
  category: string;
  question: string;
  answer: string;
  keywords: string[];
}
```

**Screen:**

1. **Search Bar**
   - Placeholder: "Search FAQs..."
   - Live filtering as you type

2. **Category Tabs**
   - Using the site
   - Triage and safety
   - Appointments
   - Privacy and data
   - Medicines and care plans
   - Emergencies

3. **Accordion**
   - Each FAQ:
     - Question (button, expandable)
     - Answer (collapsible content)
   - Keyboard navigation: Tab, Enter, Arrow keys
   - Only one open at a time (optional)

4. **Help Card** (bottom)
   - "Still need help? Contact us"
   - Link to /contact

**Sample FAQs** (from `docs/faq_content.md`):

Category: **Using the site**
- Q: How do I create an account?
  A: Click "Register" in the top right. You'll need your phone number and an OTP for verification.
- Q: I forgot my password. What do I do?
  A: Click "Forgot password" on the login page. Enter your email and follow the reset link.

Category: **Triage and safety**
- Q: What is smart triage?
  A: Smart triage is a system that helps identify how urgent your condition is. You answer questions about your symptoms, and our system suggests a priority level. A nurse or doctor always reviews and makes the final decision.
- Q: Does the system diagnose my condition?
  A: No. The system only helps identify urgency. A qualified doctor diagnoses your condition.
- Q: What if I have a life-threatening emergency?
  A: Call 108 or 112 immediately. Do not rely on this website in a true emergency.

Category: **Appointments**
- Q: Can I book an appointment online?
  A: Yes. Go to "Appointments" and choose a doctor. You'll see available slots and can book instantly.
- Q: How do I cancel an appointment?
  A: Go to "My Appointments" and click "Cancel" next to the appointment you want to cancel.

Category: **Privacy and data**
- Q: Is my health information safe?
  A: Yes. Your data is encrypted and stored securely. We follow strict privacy policies and never share your data without your consent.
- Q: Who can see my triage results?
  A: Only you and the medical staff treating you. Your data is not shared with anyone else.

Category: **Medicines and care plans**
- Q: What is a care plan?
  A: A care plan is a simple document in your language that explains what medicines to take, when to take them, what to eat, and when to come back to the hospital.
- Q: Can I print my care plan?
  A: Yes. The care plan has a "Print" button. You can also download it as a PDF.

Category: **Emergencies**
- Q: What number do I call in an emergency?
  A: Call 108 (ambulance) or 112 (emergency services) immediately.
- Q: Can I request an ambulance through the website?
  A: Yes, there is an "Emergency" button, but you must ALSO call 108 or 112. The website is not a substitute for emergency services.

**Structured Data (JSON-LD):**
```tsx
function FAQStructuredData({ faqs }: { faqs: FAQ[] }) {
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    'mainEntity': faqs.map(faq => ({
      '@type': 'Question',
      'name': faq.question,
      'acceptedAnswer': {
        '@type': 'Answer',
        'text': faq.answer,
      },
    })),
  };
  
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
    />
  );
}
```

**Accordion Component:**
```tsx
function FAQAccordion({ faqs }: { faqs: FAQ[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  
  return (
    <div className="space-y-2">
      {faqs.map(faq => (
        <div key={faq.id} className="border border-gray-300 rounded-lg">
          <button
            onClick={() => setOpenId(openId === faq.id ? null : faq.id)}
            className="w-full text-left p-4 flex justify-between items-center"
            aria-expanded={openId === faq.id}
          >
            <span className="font-semibold">{faq.question}</span>
            {openId === faq.id ? <ChevronUp /> : <ChevronDown />}
          </button>
          {openId === faq.id && (
            <div className="p-4 pt-0 text-gray-700">
              {faq.answer}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
```

**Testing:**
- Search filters live
- Accordion works with keyboard (Tab, Enter)
- Emergency FAQ shows 108 and 112 at the top
- Structured data validates (use Google Rich Results Test)

---

### 3.13 P23: Legal & Policy Pages

**Purpose:** Terms, privacy, disclaimer, accessibility, grievance, patient rights.

**Technology:**
- Markdown files in `src/data/legal/`
- LegalLayout component with TOC, version, print button

**Data Model:**

```typescript
interface LegalDocument {
  id: string;
  title: string;
  version: string;
  lastUpdated: string;
  content: string; // markdown
}
```

**LegalLayout Component:**

```tsx
function LegalLayout({ document }: { document: LegalDocument }) {
  return (
    <div className="max-w-4xl mx-auto py-8 px-4">
      {/* Banner */}
      <div className="bg-yellow-50 border border-yellow-200 rounded p-4 mb-8">
        ⚠️ Prototype for demonstration. Must be reviewed by a legal professional before real use.
      </div>
      
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-semibold mb-2">{document.title}</h1>
        <p className="text-gray-600">
          Version {document.version} | Last updated: {document.lastUpdated}
        </p>
        <button onClick={() => window.print()} className="mt-4">
          🖨️ Print
        </button>
      </div>
      
      {/* Sticky TOC (desktop) */}
      <div className="lg:grid lg:grid-cols-4 lg:gap-8">
        <aside className="hidden lg:block lg:col-span-1 sticky top-4 h-fit">
          <TableOfContents content={document.content} />
        </aside>
        
        {/* Content */}
        <article className="lg:col-span-3 prose prose-blue max-w-none">
          <MarkdownRenderer content={document.content} />
        </article>
      </div>
    </div>
  );
}
```

**Seven Pages:**

1. **Terms of Use** (`/terms`)
   - Acceptance of terms
   - User accounts and responsibilities
   - Prohibited uses
   - Intellectual property
   - Limitation of liability
   - Termination
   - Governing law
   - Changes to terms

2. **Privacy Policy** (`/privacy`)
   - What data we collect (account info, health info, usage data)
   - How we use data (providing services, improving quality, legal compliance)
   - Data sharing (only with consent or legal requirement)
   - Data security (encryption, access controls)
   - Your rights (access, correction, deletion)
   - Cookies and tracking
   - Contact for privacy concerns

3. **Medical Disclaimer** (`/disclaimer`)
   - **Not a substitute for professional medical advice**
   - Decision support only, not diagnosis or treatment
   - Emergency services (call 108/112)
   - No guarantees on accuracy or completeness
   - Consult a qualified healthcare provider
   - No doctor-patient relationship created by using the site
   - Reliance on information at your own risk

4. **Cookie Policy** (`/cookies`)
   - What cookies are
   - What cookies we use:
     - Essential: Authentication, security
     - Functional: Language preference, settings
     - Analytics: Usage statistics (anonymized)
   - How to control cookies (browser settings)
   - Third-party cookies

5. **Accessibility Statement** (`/accessibility`)
   - Commitment to accessibility (WCAG 2.1 AA goal)
   - Features:
     - Keyboard navigation
     - Screen reader support
     - High contrast mode
     - Resizable text
     - Skip-to-content link
   - Known limitations
   - Feedback: "If you encounter accessibility barriers, please contact us at [email]"
   - Conformance status (WCAG 2.1 Level AA partial conformance)
   - Date of statement

6. **Grievance Redressal** (`/grievance`)
   - Right to complain
   - How to file a grievance:
     - Online form (link)
     - Email: grievance@governmenthospital.example (placeholder)
     - Phone: [placeholder]
     - In person: [placeholder address]
   - What to include in your complaint
   - Response timeline: "We aim to respond within 7 business days"
   - Escalation process
   - Anonymity option

7. **Patient Rights and Responsibilities** (`/patient-rights`)
   - **Your Rights:**
     - Right to respectful care
     - Right to privacy and confidentiality
     - Right to information about your condition and treatment
     - Right to informed consent
     - Right to refuse treatment
     - Right to access your medical records
     - Right to complain
   - **Your Responsibilities:**
     - Provide accurate information
     - Follow treatment plans
     - Respect staff and other patients
     - Pay fees on time
     - Inform us of changes in your condition

**Cookie Banner:**

```tsx
function CookieBanner() {
  const [choice, setChoice] = useState<string | null>(localStorage.getItem('cookieChoice'));
  
  if (choice) return null;
  
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-gray-900 text-white p-4 z-50">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <p>
          We use cookies to improve your experience. Essential cookies are always enabled.
        </p>
        <div className="flex gap-2">
          <button onClick={() => { setChoice('necessary'); localStorage.setItem('cookieChoice', 'necessary'); }}>
            Accept Necessary Only
          </button>
          <button onClick={() => { setChoice('all'); localStorage.setItem('cookieChoice', 'all'); }}>
            Accept All
          </button>
          <a href="/cookies">Customize</a>
        </div>
      </div>
    </div>
  );
}
```

**Footer Links:**
```tsx
function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-300 py-8">
      <div className="max-w-6xl mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <h3 className="font-semibold mb-4">Legal</h3>
            <ul className="space-y-2">
              <li><Link to="/terms">Terms of Use</Link></li>
              <li><Link to="/privacy">Privacy Policy</Link></li>
              <li><Link to="/disclaimer">Medical Disclaimer</Link></li>
              <li><Link to="/cookies">Cookie Policy</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-semibold mb-4">Support</h3>
            <ul className="space-y-2">
              <li><Link to="/accessibility">Accessibility</Link></li>
              <li><Link to="/grievance">Grievance Redressal</Link></li>
              <li><Link to="/patient-rights">Patient Rights</Link></li>
            </ul>
          </div>
          {/* ... more columns */}
        </div>
        <div className="mt-8 pt-8 border-t border-gray-700 text-center text-sm">
          Decision support only. A clinician decides.
        </div>
      </div>
    </footer>
  );
}
```

**Print Stylesheet:**
```css
@media print {
  .no-print, nav, footer, button, .cookie-banner {
    display: none !important;
  }
  
  aside {
    display: none !important;
  }
  
  article {
    max-width: 100% !important;
  }
}
```

**Testing:**
- All seven pages reachable from footer
- Cookie banner remembers choice
- Print view is clean (no nav, footer, buttons)
- Each page has the prototype banner

---

### 3.14 P24: System Pages

**Purpose:** 404, 403, offline, maintenance, sitemap.

**Screens:**

1. **404 Not Found** (`/404`)
   - Heading: "Page not found"
   - Message: "The page you're looking for doesn't exist."
   - Search bar: "Search our site"
   - Quick links:
     - Home
     - Appointments
     - FAQs
     - Contact

2. **403 Forbidden** (`/403`)
   - Heading: "Access denied"
   - Message: "You don't have permission to view this page."
   - Explanation: "This page is only available to [role]. Please log in with the correct account or contact support."
   - Button: Back to home

3. **Offline Page** (`/offline`)
   - Heading: "You're offline"
   - Message: "Some features are still available:"
   - List:
     - ✓ View your appointments
     - ✓ Read care plans
     - ✓ Access saved protocols (if PWA)
     - ✗ Book new appointments
     - ✗ Video consultations
   - Button: Retry connection

4. **Maintenance Page** (`/maintenance`)
   - Heading: "We'll be right back"
   - Message: "The site is currently undergoing scheduled maintenance. We expect to be back online by [time]."
   - For emergencies: "Call 108 or 112"
   - Status page link (placeholder)

5. **Sitemap** (`/sitemap`)
   - HTML sitemap (not XML)
   - Sections:
     - Public pages (Home, About, Departments, Doctors, Contact, FAQs)
     - App pages (requires login)
     - Legal & policies
   - Each link with brief description

**Sitemap Example:**

```tsx
function Sitemap() {
  const sections = [
    {
      title: 'Public Pages',
      links: [
        { to: '/', label: 'Home', desc: 'Hospital homepage' },
        { to: '/about', label: 'About', desc: 'Our mission and how we work' },
        { to: '/departments', label: 'Departments', desc: 'Medical departments' },
        { to: '/doctors', label: 'Doctors', desc: 'Find a doctor' },
        { to: '/contact', label: 'Contact', desc: 'Get in touch' },
        { to: '/faqs', label: 'FAQs', desc: 'Frequently asked questions' },
      ],
    },
    {
      title: 'App (requires login)',
      links: [
        { to: '/app/appointments', label: 'Appointments', desc: 'Book and manage appointments' },
        { to: '/app/emergency', label: 'Emergency', desc: 'Request ambulance' },
        { to: '/app/consult', label: 'Tele-consult', desc: 'Video consultation' },
        { to: '/app/careplan', label: 'Care Plans', desc: 'View your care plan' },
        { to: '/app/medicines', label: 'Medicines', desc: 'Track your medicines' },
        // ... more
      ],
    },
    {
      title: 'Legal & Policies',
      links: [
        { to: '/terms', label: 'Terms of Use' },
        { to: '/privacy', label: 'Privacy Policy' },
        { to: '/disclaimer', label: 'Medical Disclaimer' },
        { to: '/cookies', label: 'Cookie Policy' },
        { to: '/accessibility', label: 'Accessibility Statement' },
        { to: '/grievance', label: 'Grievance Redressal' },
        { to: '/patient-rights', label: 'Patient Rights' },
      ],
    },
  ];
  
  return (
    <div className="max-w-4xl mx-auto py-8 px-4">
      <h1 className="text-3xl font-semibold mb-8">Sitemap</h1>
      {sections.map(section => (
        <div key={section.title} className="mb-8">
          <h2 className="text-xl font-semibold mb-4">{section.title}</h2>
          <ul className="space-y-2">
            {section.links.map(link => (
              <li key={link.to}>
                <Link to={link.to} className="text-blue-600 hover:underline">
                  {link.label}
                </Link>
                {link.desc && <span className="text-gray-600 ml-2">— {link.desc}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
```

**Metadata (All Routes):**

```tsx
// App.tsx
const routes = [
  { path: '/', title: 'Home — Government Hospital' },
  { path: '/about', title: 'About Us — Government Hospital' },
  { path: '/app/appointments', title: 'Appointments — Government Hospital TriageIQ' },
  // ... all routes
];

function App() {
  const location = useLocation();
  
  useEffect(() => {
    const route = routes.find(r => r.path === location.pathname);
    document.title = route?.title || 'Government Hospital';
  }, [location]);
  
  return (
    <>
      <Helmet>
        <title>{/* dynamic title */}</title>
        <meta property="og:title" content={/* title */} />
        <meta property="og:description" content="Decision support for hospital triage and operations" />
        <meta property="og:image" content="/og-image.png" />
        <meta property="og:type" content="website" />
        <link rel="icon" type="image/png" href="/favicon.png" />
      </Helmet>
      {/* routes */}
    </>
  );
}
```

**Skip-to-Content Link:**

```tsx
function SkipToContent() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-blue-600 focus:text-white focus:rounded"
    >
      Skip to content
    </a>
  );
}

// In layout:
<SkipToContent />
<nav>...</nav>
<main id="main-content">
  {children}
</main>
```

**Loading Skeleton:**

```tsx
function Skeleton({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse bg-gray-200 rounded ${className}`} />
  );
}

function PageSkeleton() {
  return (
    <div className="p-8 space-y-4">
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
```

**Testing:**
- Every route has a unique title
- Skip-to-content link works with keyboard (Tab, Enter)
- Offline page appears when reloading without network after first visit
- 404 page shows for non-existent routes
- 403 page shows when non-admin tries to access /app/admin

---

## Implementation Status

**Implemented (all tasks marked complete):**
- P12: Appointments — booking wizard, conflict prevention, distance sorting, .ics download
- P14: Care Plan Generator — template engine, verification, fridge sheet, read-aloud
- P16: Medicine Safety — drug resolution, Jaro-Winkler fuzzy match, interaction detection
- P17: Medication Adherence — dose scheduling, timeline UI, history heat-map, insights
- P19: Analytics — simulation engine, KPI strip, wait-time comparison chart
- P20: Admin views — AuditLogPage (CSV export), SettingsPage (data retention), ModelMonitorPage (drift warning)
- P21: Public pages — About, Departments, Department Detail, Doctors, Contact
- P22: FAQs — live search, accordion, JSON-LD schema
- P23: Legal pages — 7 documents, CookieBanner, LegalLayout, footer links
- P24: System pages — 404, 403, Offline, Maintenance, Sitemap, SkipToContent, Skeleton

**Partial implementation:**
- P11: EmergencyPage UI built; real-time Firestore ambulance tracking requires production Firestore setup
- P20: Admin user management UI built; role changes via Firebase Admin SDK require backend integration

**Deferred (not in task scope):**
- P13: Tele-consult (Jitsi embed, Web Speech API captions)
- P15: Readmission risk scoring & call list
- P18: Village Health Companion PWA

---

## Error Handling

All pages follow the same error-handling contract:

- **Loading states** — `Skeleton` / `PageSkeleton` placeholders while data loads
- **Empty states** — plain-language "nothing here yet" messages with a next action (e.g., "No appointments yet. Book one.")
- **Error states** — plain-language error text, never raw error codes; retry button where the operation is repeatable
- **Offline** — `OfflinePage` lists what still works; P18 (deferred) would extend this with the service worker
- **Permission denied** — `403 ForbiddenPage` explains the required role
- **Unknown routes** — `404 NotFoundPage` with search and quick links
- **Clinical safety** — every clinical screen carries the footer "Decision support only. A clinician decides."

Firestore transaction failures during concurrent booking surface as "This slot was just booked. Please choose another."

---

## Testing Strategy

**Property-based testing is not applicable to this spec.** The implemented modules are predominantly UI flows, Firestore CRUD, and configuration-driven pages. The pure-logic seams (slot generation, simulation, verification, dose classification) are deterministic functions with small input domains, and are covered by example-based unit tests below. No universal "for all inputs" property justifies randomized generation here.

**Unit Tests (Vitest):**
- P11: Haversine distance, ETA calculation
- P12: Conflict detection, slot generation, distance sorting
- P14: Template generation, verification logic, readability calculation
- P15: Risk scoring, driver translation
- P16: Drug resolution, interaction detection
- P17: Status rules (on-time, late, missed), insights engine
- P18: Danger sign detection (100% recall), out-of-scope detection
- P19: Simulation (FCFS vs. smart triage)

**Integration Tests:**
- P11: Real-time ambulance position updates (two windows)
- P12: Concurrent booking (transaction test)
- P13: Jitsi loads, captions work or fallback message
- P14: AI rewrite verification (drop medicine → red banner)
- P16: Typo resolution (Pantop → pantoprazole)
- P17: Missed dose creates caregiver alert (exactly once)
- P20: Role change creates audit entry

**Acceptance Tests (Checklist):**
- Each module has a checklist (P11-C1, P11-C2, etc.)
- Run after implementation
- Report PASS/FAIL with one-line evidence

**Accessibility Tests:**
- Lighthouse accessibility score >90 on 5 sample pages
- Keyboard navigation (Tab, Enter, Arrows)
- Screen reader test (manual or axe-core)
- Color contrast (automated check)

**Performance Tests:**
- P18: PWA works offline
- P18: Footprint measurement (bundle size, memory, response time)
- P19: Simulation completes <2 seconds

---

## Dependencies

**New Dependencies:**
- `leaflet` + `react-leaflet`: Maps (P11)
- `fuse.js` or `minisearch`: Fuzzy search (P16, P18, P22)
- `vite-plugin-pwa`: PWA support (P18)
- `jitsi-meet` (via iframe API, no npm package needed): Video calls (P13)
- `recharts`: Already in package.json (confirmed for P19)

**Keep Existing:**
- `react`, `react-dom`, `react-router-dom`
- `firebase` (Auth & Firestore)
- `lucide-react` (icons)
- `tailwindcss` (styling)
- `motion` (animations, used sparingly)
- `vitest` (testing)

---

## File Structure

```
src/
├── App.tsx                          ← router / layout root (all routes registered here)
├── main.tsx
├── index.css
├── firebase.ts                      ← Firebase app init
├── declarations.d.ts
│
├── assets/
├── config/                          ← app-level config
├── context/
│   └── AuthContext.tsx
├── engine/                          ← clinical scoring engine (DO NOT MODIFY)
├── i18n/                            ← internationalisation helpers
├── server/                          ← server-side utilities
│
├── services/                        ← all data-access services
│   ├── apiClient.ts
│   ├── appointmentService.ts        ← P12: haversineKm, generateSlots, bookAppointment,
│   │                                     DEMO_DOCTORS seed (10 doctors, 5 depts near Dundigal)
│   ├── bedService.ts
│   ├── bedService.test.ts
│   ├── hospitalLogic.ts
│   ├── hospitalLogic.test.ts
│   ├── patientService.ts
│   ├── patientService.test.ts
│   ├── queueService.ts
│   └── queueService.test.ts
│
├── utils/
│   └── calendarUtils.ts             ← P12: generateICS (RFC 5545 .ics download)
│
├── data/
│   ├── mockData.ts                  ← original DEMO data
│   ├── demoData.ts                  ← DEMO departments, hospitals
│   ├── c5SeedData.ts
│   ├── hospitalInfo.ts
│   ├── faqData.ts                   ← P22: 14 FAQs across 6 categories
│   ├── drugs.json                   ← P16: 40 common Indian medicines
│   └── interactions.json            ← P16: 14 interaction pairs
│
├── modules/                         ← feature modules (only these 4 exist)
│   ├── analytics/
│   │   ├── simulationEngine.ts      ← P19: simulateFCFS, simulateSmartTriage
│   │   └── (no separate page — AnalyticsPage.tsx lives in components/views/)
│   ├── careplan/
│   │   ├── types.ts                 ← P14: Medicine, FollowUp, DischargeSummary, etc.
│   │   ├── carePlanEngine.ts        ← P14: buildTemplatePlan, verifyPlan, readabilityGrade
│   │   └── CarePlanPage.tsx         ← P14: 3-tab UI (Source, Plan, Fridge Sheet)
│   ├── medsafety/
│   │   ├── drugService.ts           ← P16: normalize, jaroWinkler, resolveDrug, checkPatient
│   │   └── MedSafetyPage.tsx        ← P16: patient info, medicine textarea, alert list
│   └── adherence/
│       ├── types.ts                 ← P17: MedicineSchedule, DoseEvent, DoseStatus
│       ├── adherenceEngine.ts       ← P17: generateSchedule, classifyDose, detectMissed
│       └── MedicinesPage.tsx        ← P17: Today/History/Insights tabs
│
├── pages/
│   ├── LandingPage.tsx
│   ├── StaffLoginPage.tsx
│   ├── StaticPages.tsx
│   ├── AppointmentsPage.tsx         ← P12: 4-step booking wizard + My Appointments
│   ├── EmergencyPage.tsx            ← P11: emergency request + tracking UI
│   ├── AboutPage.tsx                ← P21: mission, how triage works, data safety, timeline
│   ├── DepartmentsPage.tsx          ← P21: 5 department cards
│   ├── DepartmentDetailPage.tsx     ← P21: detail + DEMO doctors + Book button
│   ├── DoctorsPage.tsx              ← P21: search + filters + DEMO doctor cards
│   ├── ContactPage.tsx              ← P21: OSM map + contact form + grievance link
│   ├── FAQsPage.tsx                 ← P22: live search + category tabs + accordion
│   ├── SitemapPage.tsx              ← P24: HTML sitemap (3 sections)
│   ├── legal/
│   │   ├── TermsPage.tsx            ← P23
│   │   ├── PrivacyPage.tsx          ← P23
│   │   ├── DisclaimerPage.tsx       ← P23
│   │   ├── CookiePolicyPage.tsx     ← P23
│   │   ├── AccessibilityPage.tsx    ← P23
│   │   ├── GrievancePage.tsx        ← P23
│   │   └── PatientRightsPage.tsx    ← P23
│   ├── portals/                     ← patient/caregiver portal pages
│   └── system/
│       ├── NotFoundPage.tsx         ← P24
│       ├── ForbiddenPage.tsx        ← P24
│       ├── OfflinePage.tsx          ← P24
│       └── MaintenancePage.tsx      ← P24
│
├── components/
│   ├── brand/
│   │   ├── Intro.tsx
│   │   └── Logo.tsx
│   ├── common/
│   │   ├── CookieBanner.tsx         ← P23: accept/accept-all/customise, persists to localStorage
│   │   ├── ConfirmationModal.tsx
│   │   ├── DisclaimerBanner.tsx
│   │   ├── Header.tsx
│   │   ├── LegalLayout.tsx          ← P23: sticky TOC, version, print button, prototype banner
│   │   ├── PatientDrawer.tsx
│   │   ├── Sidebar.tsx
│   │   ├── Skeleton.tsx             ← P24: Skeleton + PageSkeleton preset
│   │   ├── SkipToContent.tsx        ← P24: visually hidden skip link, targets #main-content
│   │   └── ToastContainer.tsx
│   ├── charts/
│   └── views/                       ← one file per staff view
│       ├── AlertsPage.tsx
│       ├── AnalyticsPage.tsx        ← P19: KPI strip, charts, simulation controls, model monitor
│       ├── AuditLogPage.tsx         ← P20: append-only audit table, actor/action/date filters, CSV export
│       ├── BedBoardPage.tsx
│       ├── BedFinderPage.tsx
│       ├── LabWorkflowPage.tsx
│       ├── OverviewPage.tsx
│       ├── PartnerHospitalsPage.tsx
│       ├── PatientsPage.tsx
│       ├── QueuesPage.tsx
│       ├── SettingsPage.tsx         ← P20: data retention section + demo-patient delete
│       ├── TransfersPage.tsx
│       ├── TriagePage.tsx           ← P12: L4/L5 banner → book appointment
│       └── WaitingDisplayPage.tsx
│
└── layouts/
    ├── EmergencyLayout.tsx
    ├── PortalLayout.tsx             ← patient/caregiver portal shell
    ├── PublicLayout.tsx             ← P23/P24: footer with all 7 legal links + nav links
    └── StaffLayout.tsx
```

**Key corrections from original design:**
- `appointmentService.ts` lives in `src/services/`, not `src/modules/appointments/`
- `calendarUtils.ts` lives in `src/utils/`, not inside a module
- `drugs.json` and `interactions.json` live in `src/data/`
- `faqData.ts` is in `src/data/`
- P19 `simulationEngine.ts` is in `src/modules/analytics/` but `AnalyticsPage.tsx` is in `src/components/views/`
- P20 Admin features (AuditLogPage, SettingsPage) are enhanced views in `src/components/views/`, not a separate `src/modules/admin/` folder
- P21 public pages are in `src/pages/` (not `src/pages/public/`)
- P22 FAQsPage is in `src/pages/`
- P23 legal pages are in `src/pages/legal/`
- P24 system pages are in `src/pages/system/`
- The layouts folder has `PortalLayout.tsx` (not "StaffLayout for patient portal")
- No `src/models/` directory was created (P15 was deferred)
- P11 emergency is a single `EmergencyPage.tsx` in `src/pages/` (no sub-module folder)

---

## Known Limitations & Future Work

**P11 Emergency:**
- Demo driver simulation is not a real ambulance tracker
- Production needs IoT integration with actual ambulance GPS

**P13 Tele-consult:**
- Public Jitsi server is demo only; production needs self-hosted or HIPAA-compliant provider
- Web Speech API not supported on all browsers; fallback to manual typing

**P14 Care Plan:**
- Telugu translation must be reviewed by native speaker
- Verification logic is rules-based, not NLP; edge cases may slip through

**P15 Readmission Risk:**
- Model is trained on synthetic data; production needs real hospital data
- Bias audit is retrospective; real-time monitoring needed

**P16 Medicine Safety:**
- Demo drug reference has only 40 medicines; production needs full authoritative database
- Interaction table is not comprehensive; must be replaced with FDA/MHRA data

**P18 Village Companion:**
- Protocol content is placeholder; real ICDS/NHM protocols needed
- Danger sign list is not exhaustive; must be validated by clinical team

**P19 Analytics:**
- Wait-time simulation uses simplified assumptions; real queue dynamics are more complex

**All Modules:**
- Accessibility: Full WCAG validation requires manual testing with assistive tech
- Localization: Telugu and Hindi translations are machine-generated; professional translation needed

---

## Documentation Deliverables

After implementation:
- `README.md`: Updated with all modules, setup, and usage
- `docs/HANDOFF.md`: Done, Next, Known bugs
- `docs/ATTRIBUTIONS.md`: Credit for ambulance-tracker inspiration, OpenStreetMap, Jitsi, etc.
- `docs/DECISIONS.md`: Key design decisions, assumptions, production notes
- `docs/RESULTS.md`: Test results, match accuracy, recall figures
- `docs/FOOTPRINT.md`: PWA performance metrics
- `docs/PROMPTS.md`: Exact prompts used and results

---

## Final Checklist Table

After all modules are complete, generate a table:

| Item | Status | Evidence |
|------|--------|----------|
| P11-C1 | PASS | Permission denied → manual address form shown |
| P11-C2 | PASS | Two windows show ambulance moving in real-time |
| P11-C3 | PASS | Location sharing stops after "Arrived" status |
| P11-C4 | PASS | 108 and 112 always visible on page |
| ... | ... | ... |
| P24-C3 | PASS | Offline page loads when network off after first visit |

---

**END OF DESIGN DOCUMENT**

This design is comprehensive and ready for implementation. Each module is self-contained with clear data models, screen layouts, core functions, and testing criteria. The design follows all principles from Section 1 (visual design, clinical safety, technical architecture) and the master prompt requirements.

Next step: Generate `tasks.md` with one task group per module (P11-P24), breaking each module into implementation sub-tasks with clear acceptance criteria.
