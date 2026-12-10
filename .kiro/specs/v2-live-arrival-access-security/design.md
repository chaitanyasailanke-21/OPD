# Design Document

## Introduction

This design document specifies the architecture, components, data models, and integration patterns for **v2-live-arrival-access-security**, a comprehensive thirteen-group (V0–V12) redesign of the Government Hospital TriageIQ platform. The design covers:

- **V0**: Product rebrand and design system foundation
- **V1**: Pre-arrival PIN-protected links for public access
- **V2**: Firebase Authentication for staff
- **V3**: Live driver location tracking with anonymized identifiers
- **V4**: Ambulance arrival modal notifications
- **V5**: Escalation timers on triage cards
- **V6**: Public self-triage form
- **V7**: Public waiting list display
- **V8**: Staff view toggle between public and private modes
- **V9**: Language preference chips
- **V10**: Offline mode with staleness indicators
- **V11**: PWA install prompts and configuration
- **V12**: Cleanup and polish sweep

The design maintains the existing triage engine (`src/engine`) as an immutable black box and builds on the current React 19 + TypeScript + Vite + Tailwind CSS v4 + Firebase Auth/Firestore + FastAPI backend stack.

---

## Architecture

### Overall System Architecture

The platform follows a **three-tier architecture** with clear separation between presentation, business logic, and data layers:

```
┌─────────────────────────────────────────────────────────────┐
│                     Presentation Layer                       │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐           │
│  │   Public   │  │   Staff    │  │   Driver   │           │
│  │   Views    │  │   Views    │  │   Views    │           │
│  └────────────┘  └────────────┘  └────────────┘           │
│         │              │              │                      │
│         └──────────────┴──────────────┘                     │
│                        │                                     │
└────────────────────────┼─────────────────────────────────────┘
                         │
┌────────────────────────┼─────────────────────────────────────┐
│                 Business Logic Layer                         │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐           │
│  │  Context   │  │  Services  │  │   Engine   │           │
│  │ Providers  │  │            │  │ (Immutable)│           │
│  └────────────┘  └────────────┘  └────────────┘           │
│         │              │              │                      │
│         └──────────────┴──────────────┘                     │
│                        │                                     │
└────────────────────────┼─────────────────────────────────────┘
                         │
┌────────────────────────┼─────────────────────────────────────┐
│                     Data Layer                               │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐           │
│  │  Firebase  │  │   Local    │  │   Service  │           │
│  │ Firestore  │  │  Storage   │  │   Worker   │           │
│  └────────────┘  └────────────┘  └────────────┘           │
└──────────────────────────────────────────────────────────────┘
```

### Architectural Patterns

#### 1. **Offline-First Architecture (V10)**

The platform uses an **optimistic UI with cache-first strategy**:

- **Firestore SDK** handles automatic caching of queried documents
- **React Context** provides connection state monitoring
- **UI Layer** responds to connection state changes with read-only mode
- **Service Worker** (V11) caches static assets, NOT Firestore data

```typescript
// Connection state flow
Firestore onSnapshot → ConnectionMonitor Context → UI State
                              ↓
                    isOnline: boolean
                    lastSyncTime: Date
                              ↓
                    UI renders accordingly
```

#### 2. **Role-Based Access Control (V2)**

Three distinct user categories with different access patterns:

```
Public Users → No Auth → Limited Routes → Public Data Only
     ↓
     [PIN Protection for Pre-Arrival Links]
     
Staff Users → Firebase Auth → Hospital Domain Check → Full Access
     ↓
     [Email/Password or Google Sign-In]
     
Driver Users → Limited Auth → Anonymized Data Only → Case Tracking
     ↓
     [Case-specific access tokens]
```

#### 3. **Real-Time Data Synchronization**

Firestore real-time listeners power live updates:

- **Patient triage changes** → All staff views update within 3s
- **Ambulance arrival** → Modal triggers across all active staff sessions
- **Queue movements** → Public waiting list updates every 60s
- **Bed availability** → Bed board refreshes on status change

#### 4. **Progressive Enhancement**

The platform degrades gracefully:

- **Online**: Full CRUD operations, real-time updates
- **Offline**: Read-only cached data with staleness warnings
- **PWA Installed**: Instant launch, offline asset loading
- **PWA Not Installed**: Standard web app behavior

---

## Component Architecture

### Component Hierarchy

```
App (Router Root)
├── Public Routes (No Auth)
│   ├── PublicHomePage
│   ├── PublicContactPage (V0)
│   ├── PublicTriageFormPage (V6)
│   ├── PublicWaitingListPage (V7)
│   ├── PreArrivalLinkPage (V1)
│   │   ├── PINEntryForm
│   │   └── CaseStatusView
│   └── PublicLegalPages
│
├── Auth Routes (Firebase Auth Required)
│   ├── LoginPage
│   │   ├── EmailPasswordForm
│   │   └── GoogleSignInButton
│   └── ProtectedRoute (HOC for domain check)
│
├── Staff Routes (Hospital Domain Required)
│   ├── PortalLayout
│   │   ├── Header (V2, V8, V11)
│   │   │   ├── UserBadge
│   │   │   ├── StaffViewToggle (V8)
│   │   │   ├── PWAInstallPrompt (V11)
│   │   │   └── OfflineBanner (V10)
│   │   ├── Sidebar
│   │   └── MainContent
│   │       ├── OverviewPage
│   │       ├── PatientsPage
│   │       │   ├── LanguageFilter (V9)
│   │       │   └── PatientCard
│   │       │       ├── LanguageChips (V9)
│   │       │       └── EscalationTimer (V5)
│   │       ├── QueuesPage
│   │       ├── TriagePage
│   │       ├── BedBoardPage
│   │       ├── TransfersPage
│   │       ├── LabWorkflowPage
│   │       ├── AlertsPage
│   │       ├── AnalyticsPage
│   │       ├── AuditLogPage
│   │       └── SettingsPage
│   └── AmbulanceArrivalModal (V4)
│
├── Driver Routes (Case-specific Access)
│   └── DriverView (V3)
│       ├── CaseList
│       └── CaseDetailCard
│           ├── AnonymizedIdentifier
│           ├── LocationInfo
│           └── StatusUpdateButtons
│
└── Shared Components
    ├── DisclaimerBanner
    ├── ClinicalFooter
    ├── HelpDrawer
    ├── ConfirmationModal
    └── ToastContainer
```

### Key Component Specifications

#### V0: Design System Components

**DesignSystemProvider**
- Wraps App root
- Provides theme tokens (light/dark mode)
- Manages `prefers-reduced-motion` detection
- Enforces design token usage across components

**ClinicalFooter** (Redesigned)
- Shows only: Legal links + "Emergency: 108 or 112"
- Removes: Address, map, phone, email, social media
- Responsive: Stacks on mobile, inline on desktop

**ContactMessageForm** (New)
- Fields: name (required), topic (dropdown), message (textarea), consent (checkbox)
- Validation: Client-side with inline errors
- Submission: Writes to Firestore `contactMessages` collection
- Error handling: Recoverable retry on Firestore failure

#### V1: Pre-Arrival PIN Links

**PreArrivalLinkPage**
- Route: `/pre-arrival/:caseToken`
- Displays `PINEntryForm` on initial load
- Validates PIN against Firestore `preArrivalLinks/:caseToken`
- Tracks failed attempts (max 3, 15-minute lockout)
- Shows `CaseStatusView` on successful PIN entry

**PINEntryForm**
```typescript
interface PINEntryFormProps {
  caseToken: string;
  onSuccess: (caseData: PreArrivalCaseData) => void;
  onLockout: (remainingMinutes: number) => void;
}
```
- 6-digit numeric input (auto-focus)
- Real-time validation
- Failed attempt counter UI
- Lockout countdown timer

**CaseStatusView**
```typescript
interface CaseStatusViewProps {
  caseData: PreArrivalCaseData;
}
interface PreArrivalCaseData {
  caseIdentifier: string; // "Case #A1234"
  triageLevel: AcuityPriority;
  queuePosition: number;
  estimatedWaitMins: number;
  language?: string[]; // V9 integration
}
```
- Read-only display
- Auto-refreshes every 60s
- Expires after 48h or discharge

#### V2: Firebase Authentication

**AuthProvider** (Context)
```typescript
interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  isHospitalStaff: boolean;
}
```
- Wraps App root
- Monitors Firebase Auth state
- Verifies hospital email domain
- Persists auth across sessions

**ProtectedRoute** (HOC)
```typescript
<ProtectedRoute
  component={PatientsPage}
  requiredRole="Staff"
/>
```
- Redirects unauthenticated users to `/login`
- Validates hospital domain
- Shows error for non-staff emails

**LoginPage**
- Email/password form
- Google Sign-In button
- Domain validation error display
- Redirect to intended route after login

#### V3: Live Driver Location

**DriverView**
- Route: `/driver/cases`
- Lists assigned ambulance cases
- Displays only: Case #, pickup location, destination, ETA
- Status update buttons: Dispatched → Enroute → Arrived
- Real-time Firestore listeners for case updates

**CaseDetailCard** (Driver variant)
```typescript
interface DriverCaseData {
  caseIdentifier: string; // "Case #A1234"
  ambulanceCallSign: string;
  pickupLocation: string;
  destination: string;
  estimatedArrivalTime: string;
  status: 'Dispatched' | 'Enroute' | 'Arrived';
}
```
- NO patient name, MRN, age, gender, complaint, triage level
- Large touch targets (≥44px) for in-vehicle use
- High contrast for outdoor visibility

#### V4: Ambulance Arrival Modal

**AmbulanceArrivalModal**
```typescript
interface AmbulanceArrivalModalProps {
  arrival: AmbulanceArrival;
  onAcknowledge: () => void;
  onViewQueue: () => void;
  onDismiss: () => void;
}
interface AmbulanceArrival {
  caseIdentifier: string;
  ambulanceCallSign: string;
  referringFacility: string;
  estimatedTriageLevel?: AcuityPriority;
  arrivalTimestamp: string;
}
```
- Full-screen overlay (z-index: 9999)
- Action buttons: Acknowledge & Triage, View Queue, Dismiss
- Notification sound (respects `prefers-reduced-motion`)
- Auto-queues multiple arrivals (2s spacing)
- Dismissed arrivals → Header notification list

**AmbulanceArrivalProvider** (Context)
- Listens to Firestore `ambulances` collection
- Triggers modal on status change to "Arrived"
- Manages modal queue state
- Logs acknowledgment to audit collection

#### V5: Escalation Timers

**EscalationTimer**
```typescript
interface EscalationTimerProps {
  patientId: string;
  triageLevel: AcuityPriority;
  triageTimestamp: string;
}
```
- Calculates countdown using `src/engine/rules.ts` logic (read-only)
- Updates every 30s
- Color coding:
  - Default: Neutral grey (#6B7280)
  - ≤5 minutes: Amber (#F57C00)
  - Overdue: Red (#D32F2F) with pulse animation
- Format: "Escalates in: 1h 23m" or "45m 12s" or "ESCALATION DUE"
- Settings toggle for visibility (per-user Firestore preference)

**EscalationTimerService**
```typescript
interface EscalationRule {
  fromLevel: AcuityPriority;
  toLevel: AcuityPriority;
  thresholdMinutes: number;
}
// Reads from src/engine/rules.ts WITHOUT modification
function calculateRemainingTime(
  triageLevel: AcuityPriority,
  triageTimestamp: string
): number | null;
```

#### V6: Public Self-Triage Form

**PublicTriageFormPage**
- Route: `/public/triage`
- No authentication required
- Prominent disclaimer: "This is not a medical assessment. Emergency cases should call 108 or 112 immediately."

**SelfTriageForm**
```typescript
interface SelfTriageFormData {
  patientName: string; // required
  age: number; // required
  gender: 'Female' | 'Male' | 'Other'; // required
  contactNumber: string; // required
  chiefComplaint: string; // required, free text
  symptoms: string[]; // multi-select checklist
  painScale: number; // 0-10 slider
  arrivalMethod: 'Walk-in' | 'Private Vehicle' | 'Ambulance'; // required
  consent: boolean; // required
}
```
- Client-side validation with inline errors
- Writes to Firestore `publicTriageSubmissions` collection
- Returns generated Case #A#### and estimated queue position
- NO automated triage scoring (staff review required)

#### V7: Public Waiting List

**PublicWaitingListPage**
- Route: `/public/waiting`
- No authentication required
- Large-format display (≥24px font, high contrast)
- English/Hindi language toggle

**PublicWaitingList**
```typescript
interface PublicWaitingItem {
  caseIdentifier: string; // "Case #A1234"
  triageLevel: AcuityPriority;
  queuePosition: number;
  estimatedWaitMins: number;
}
```
- Auto-updates every 60s
- Sorted by: triage priority (L1 highest) → arrival time (oldest first)
- Removes cases within 10s of status change to "Called"
- NO patient names, ages, complaints, or identifying info

**LanguageToggle** (V7)
```typescript
interface LanguageToggleProps {
  current: 'en' | 'hi';
  onChange: (lang: 'en' | 'hi') => void;
}
// Triage labels:
// EN: Critical, Emergency, Urgent, Semi-Urgent, Non-Urgent
// HI: गंभीर, तत्काल, जरूरी, अर्ध-जरूरी, गैर-जरूरी
```

#### V8: Staff View Toggle

**StaffViewToggle** (Header component)
```typescript
interface StaffViewToggleProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}
```
- Visible only to authenticated staff
- State persists in `sessionStorage` (resets on login)
- Shows/hides: "Public View Active" banner

**PublicViewBanner**
- Persistent top banner when toggle enabled
- Yellow background (#FEF3C7), dark text
- Icon: Eye symbol
- Text: "Public View Active - Patient details hidden"

**usePublicViewMode** (Hook)
```typescript
function usePublicViewMode(): {
  isPublicView: boolean;
  setPublicView: (enabled: boolean) => void;
  maskPatientData: (patient: Patient) => PublicPatient;
};
interface PublicPatient {
  caseIdentifier: string;
  triageLevel: AcuityPriority;
  // All other identifying fields removed
}
```

#### V9: Language Preference Chips

**LanguageChips**
```typescript
interface LanguageChipsProps {
  languages: string[]; // ISO 639-1 2-letter codes
  maxDisplay?: number; // default: 3
}
```
- Display: 2-letter codes (HI, EN, TE, UR, TA, BN, MR, GU, KN, ML, OR, PA)
- Styling: Grey background (#E5E7EB), dark text (#1F2937), 4px radius
- Tooltip: Full language name on hover
- Overflow: Show first 2 + "+N more" indicator

**LanguageSelector** (Patient intake form)
```typescript
interface LanguageSelectorProps {
  selected: string[];
  onChange: (languages: string[]) => void;
}
// Options: 12 Indian languages
// Multi-select dropdown
```

**LanguageFilter** (Patients page)
```typescript
interface LanguageFilterProps {
  selected: string[];
  onChange: (languages: string[]) => void;
  onApply: () => void;
}
```
- Multi-select dropdown in Patients Page header
- Filters patient list by language preference
- Shows count of matching patients

#### V10: Offline Mode

**ConnectionMonitor** (Context)
```typescript
interface ConnectionState {
  isOnline: boolean;
  lastSyncTime: Date | null;
  dataFreshnessMinutes: number | null;
}
```
- Monitors Firestore `onSnapshot` connection state
- Detects offline within 5 seconds
- Updates `lastSyncTime` on successful sync

**OfflineBanner** (Header component)
```typescript
interface OfflineBannerProps {
  lastSyncTime: Date;
  isStale: boolean; // true if >5 minutes
}
```
- Persistent banner: "OFFLINE MODE: Viewing cached data from [timestamp]"
- Red background (#FEE2E2), dark text
- Shows human-readable time (e.g., "5 minutes ago")

**StalenessIndicator**
```typescript
interface StalenessIndicatorProps {
  lastSyncTime: Date;
  threshold: number; // minutes, default: 5
}
```
- Amber warning icon (⚠️) with tooltip
- Tooltip: "Data last updated: [timestamp]"
- Appears on each data section (patients, queues, beds)

**OfflineActionBlocker** (Hook)
```typescript
function useOfflineActions(): {
  isOnline: boolean;
  blockAction: (actionName: string) => boolean;
  showOfflineModal: () => void;
};
```
- Disables all write buttons when offline
- Greyed appearance + "Offline" tooltip
- Modal on attempted write: "This action requires network connectivity"

#### V11: PWA Install

**PWAInstallPrompt** (Header component)
```typescript
interface PWAInstallPromptProps {
  onInstall: () => void;
  onDismiss: () => void;
}
```
- Shows when `beforeinstallprompt` event fires
- Banner: Blue background (#DBEAFE), "Install TriageIQ" button
- Triggers native browser prompt on click
- Hides after install or dismissal (localStorage)

**ServiceWorkerManager**
```typescript
class ServiceWorkerManager {
  register(): Promise<ServiceWorkerRegistration>;
  checkForUpdates(): Promise<boolean>;
  showUpdatePrompt(): void;
}
```
- Registers service worker on production build
- Caches: HTML, CSS, JS, fonts, icons, manifest
- Does NOT cache: API responses, Firestore data
- Shows "Refresh" prompt on new version available

**manifest.json** (V11)
```json
{
  "name": "Government Hospital TriageIQ",
  "short_name": "TriageIQ",
  "theme_color": "#0B5FA5",
  "background_color": "#FFFFFF",
  "display": "standalone",
  "scope": "/",
  "start_url": "/",
  "icons": [
    {
      "src": "/icons/icon-192x192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icons/icon-512x512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

#### V12: Cleanup Components

**CodeQualityChecks** (Pre-commit hooks)
- ESLint: Zero errors, zero warnings
- TypeScript: Zero `any` types in new code
- Unused imports/variables removed
- TODO/FIXME/HACK comments removed (unless tracked)

**AccessibilityAudit** (Manual + axe DevTools)
- 14 staff views + 3 public routes
- Zero violations
- Keyboard navigation verified
- Focus indicators ≥3:1 contrast

---

## Data Models

### Firestore Collections

#### 1. **preArrivalLinks** (V1)

```typescript
interface PreArrivalLink {
  id: string; // Auto-generated document ID
  caseToken: string; // Unique URL token
  patientId: string; // References patients collection
  pinHash: string; // SHA-256 hashed 6-digit PIN
  failedAttempts: number; // Increments on invalid PIN
  lockedUntil: Timestamp | null; // Set after 3 failures
  createdAt: Timestamp;
  expiresAt: Timestamp; // 48 hours after creation
  accessed: boolean;
  lastAccessedAt: Timestamp | null;
  lastAccessedIp: string | null; // Anonymized (last octet masked)
}

// Security rules
// - Public read: Only with valid caseToken
// - Write: Staff only
// - PIN never stored in plaintext
```

#### 2. **publicTriageSubmissions** (V6)

```typescript
interface PublicTriageSubmission {
  id: string;
  caseIdentifier: string; // Generated "Case #A####"
  patientName: string;
  age: number;
  gender: 'Female' | 'Male' | 'Other';
  contactNumber: string;
  chiefComplaint: string;
  symptoms: string[];
  painScale: number; // 0-10
  arrivalMethod: 'Walk-in' | 'Private Vehicle' | 'Ambulance';
  consentGiven: boolean;
  submittedAt: Timestamp;
  reviewed: boolean;
  reviewedBy: string | null;
  officialPatientId: string | null; // Linked after staff creates patient record
  officialTriageLevel: AcuityPriority | null;
  status: 'Pending' | 'Reviewed' | 'Created' | 'Duplicate';
}

// Security rules
// - Public write: Anyone (rate-limited)
// - Read: Staff only
```

#### 3. **contactMessages** (V0)

```typescript
interface ContactMessage {
  id: string;
  name: string;
  topic: 'General Inquiry' | 'Grievance' | 'Feedback' | 'Emergency Services' | 'Medical Records' | 'Other';
  message: string;
  consentGiven: boolean;
  submittedAt: Timestamp;
  read: boolean;
  readBy: string | null;
  readAt: Timestamp | null;
  responded: boolean;
  responseNotes: string | null;
}

// Security rules
// - Public write: Anyone (rate-limited)
// - Read: Staff only
```

#### 4. **patients** (Enhanced for V3, V9)

```typescript
interface Patient {
  // ... existing fields from types/index.ts ...
  
  // V9: Language preference
  languagePreferences: string[]; // ISO 639-1 codes: ['hi', 'en', 'te']
  
  // V3: Ambulance case anonymization
  caseIdentifier: string; // "Case #A1234" (derived from ID)
  
  // V1: Pre-arrival link association
  preArrivalLinkId: string | null;
}

// Security rules
// - Staff: Full CRUD
// - Drivers: Read case identifier + status only
// - Public (via pre-arrival link): Read case identifier, triage, queue only
```

#### 5. **ambulances** (V3, V4)

```typescript
interface Ambulance {
  id: string;
  callSign: string; // "AMB-01", "ALS-05"
  type: 'BLS' | 'ALS' | 'CCT';
  currentCaseId: string | null;
  status: 'Available' | 'Dispatched' | 'Enroute' | 'Arrived' | 'Clearing';
  pickupLocation: string;
  destination: string;
  estimatedArrivalTime: Timestamp | null;
  actualArrivalTime: Timestamp | null;
  driverUserId: string | null;
  lastLocationUpdate: Timestamp;
  // Location tracking (if implemented)
  latitude: number | null;
  longitude: number | null;
}

// Security rules
// - Staff: Full CRUD
// - Drivers: Update status of assigned ambulance only
// - Public: No access
```

#### 6. **auditLog** (Enhanced for V1, V3, V4, V7, V10)

```typescript
interface AuditLogEntry {
  // ... existing fields from types/index.ts ...
  
  // V1: Pre-arrival link events
  eventType: 'PIN Access Success' | 'PIN Access Failure' | 'Pre-Arrival Link Generated' | 'Pre-Arrival Link Expired'
            | 'Driver Status Update' | 'Ambulance Arrival' | 'Public Triage Submission'
            | 'Offline Period';
  
  // Additional context
  caseIdentifier: string | null;
  ipAddress: string | null; // Anonymized
  metadata: Record<string, any>; // Event-specific data
}

// Security rules
// - Write: System + Staff only
// - Read: Staff with Audit role only
```

#### 7. **userPreferences** (V5, V8)

```typescript
interface UserPreference {
  userId: string; // Firebase Auth UID
  email: string;
  
  // V5: Escalation timer visibility
  showEscalationTimers: boolean; // default: true
  
  // V8: Staff view toggle (NOTE: sessionStorage, not Firestore)
  // publicViewMode: boolean; // Intentionally NOT persisted
  
  // Other preferences
  theme: 'light' | 'dark' | 'system';
  notificationSound: boolean; // default: true
  language: 'en' | 'hi' | 'te';
}

// Security rules
// - Read/Write: Own user preferences only
```

---

## Integration Patterns

### Firebase Authentication Flow (V2)

```
┌─────────────────┐
│   User Action   │
│  (Login Click)  │
└────────┬────────┘
         │
         ▼
┌─────────────────────────────┐
│  AuthProvider.loginWithX()  │
│  - Firebase Auth SDK call   │
│  - Await auth state change  │
└────────┬────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Domain Validation Check      │
│  - Extract email domain       │
│  - Match against hospital     │
│    domain pattern             │
└────────┬──────────────────────┘
         │
    ┌────┴────┐
    │  Valid? │
    └────┬────┘
         │
    ┌────┴─────┐
    │   YES    │   NO
    ▼          ▼
┌───────┐  ┌──────────────┐
│ Allow │  │ Deny + Error │
└───┬───┘  └──────────────┘
    │
    ▼
┌─────────────────────────┐
│  Set AuthContext.user   │
│  Redirect to Dashboard  │
└─────────────────────────┘
```

**Domain Validation Logic**:
```typescript
function isHospitalStaffEmail(email: string): boolean {
  const hospitalDomains = [
    '@govhospital.in',
    '@health.gov.in',
    // Add more patterns as needed
  ];
  return hospitalDomains.some(domain => email.endsWith(domain));
}
```

### Pre-Arrival Link Access Flow (V1)

```
┌─────────────────────────────┐
│  User Visits Pre-Arrival    │
│  URL: /pre-arrival/:token   │
└────────┬────────────────────┘
         │
         ▼
┌─────────────────────────────┐
│  Fetch preArrivalLinks doc  │
│  by caseToken               │
└────────┬────────────────────┘
         │
    ┌────┴────┐
    │  Found? │
    └────┬────┘
         │
    ┌────┴─────┐
    │   YES    │   NO
    ▼          ▼
┌───────┐  ┌──────────┐
│ Next  │  │ 404 Page │
└───┬───┘  └──────────┘
    │
    ▼
┌─────────────────────────────┐
│  Check expiresAt, lockedUntil │
└────────┬────────────────────┘
         │
    ┌────┴────┐
    │ Expired/│
    │ Locked? │
    └────┬────┘
         │
    ┌────┴─────┐
    │   YES    │   NO
    ▼          ▼
┌───────┐  ┌───────────────┐
│ Error │  │ Show PIN Form │
└───────┘  └───────┬───────┘
                   │
                   ▼
         ┌──────────────────┐
         │  User Enters PIN  │
         └──────────┬────────┘
                    │
                    ▼
         ┌──────────────────────┐
         │  Hash PIN + Compare  │
         │  with stored pinHash │
         └──────────┬───────────┘
                    │
               ┌────┴────┐
               │  Match? │
               └────┬────┘
                    │
               ┌────┴─────┐
               │   YES    │   NO
               ▼          ▼
    ┌────────────────┐  ┌────────────────────┐
    │ Grant Access   │  │ Increment Attempts │
    │ Show Case Data │  │ Lock if ≥3         │
    └────────────────┘  └────────────────────┘
```

**PIN Hashing**:
```typescript
async function hashPIN(pin: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(pin);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
```

### Ambulance Arrival Notification Flow (V4)

```
┌──────────────────────────────┐
│  Driver Updates Status       │
│  ambulances.status = "Arrived"│
└────────┬─────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Firestore onSnapshot Trigger │
│  (AmbulanceArrivalProvider)   │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Filter: status === "Arrived" │
│  AND arrivalTime is new       │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Add to Modal Queue           │
│  (If queue empty, show now)   │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Play Notification Sound      │
│  (If notificationSound ON)    │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Render AmbulanceArrivalModal │
│  with case + ambulance data   │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Staff Interacts:             │
│  - Acknowledge → Triage Page  │
│  - View Queue → Queues Page   │
│  - Dismiss → Header Notif     │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Log to auditLog              │
│  Remove from queue            │
│  Show next modal (if any)     │
└───────────────────────────────┘
```

**Multiple Arrival Queuing**:
```typescript
class ArrivalQueue {
  private queue: AmbulanceArrival[] = [];
  private isShowing: boolean = false;
  
  enqueue(arrival: AmbulanceArrival): void {
    this.queue.push(arrival);
    if (!this.isShowing) {
      this.showNext();
    }
  }
  
  private showNext(): void {
    if (this.queue.length === 0) {
      this.isShowing = false;
      return;
    }
    this.isShowing = true;
    const arrival = this.queue.shift()!;
    this.displayModal(arrival);
  }
  
  onModalClosed(): void {
    setTimeout(() => this.showNext(), 2000); // 2-second spacing
  }
}
```

### Offline Mode State Management (V10)

```
┌───────────────────────────────┐
│  Firestore onSnapshot         │
│  Connection State Monitoring  │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Detect Connection Loss       │
│  (No updates for 5 seconds)   │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  ConnectionMonitor Context    │
│  isOnline = false             │
│  lastSyncTime = now()         │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  UI Responds:                 │
│  - Show OfflineBanner         │
│  - Disable Write Actions      │
│  - Continue Showing Cache     │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Every 30s: Check Staleness  │
│  If >5 mins → Show ⚠️         │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  User Attempts Write Action   │
│  → Show "Offline" Modal       │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Connection Restored          │
│  onSnapshot fires with data   │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  ConnectionMonitor Context    │
│  isOnline = true              │
│  lastSyncTime = now()         │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  UI Responds:                 │
│  - Hide OfflineBanner         │
│  - Re-enable Write Actions    │
│  - Refresh All Listeners      │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Log Offline Period to Audit  │
│  (start, end, affected user)  │
└───────────────────────────────┘
```

**Connection Detection**:
```typescript
class ConnectionMonitor {
  private lastHeartbeat: Date = new Date();
  private checkInterval: NodeJS.Timeout;
  
  constructor(private onConnectionChange: (online: boolean) => void) {
    this.checkInterval = setInterval(() => this.check(), 1000);
  }
  
  onFirestoreUpdate(): void {
    this.lastHeartbeat = new Date();
  }
  
  private check(): void {
    const secondsSinceHeartbeat = 
      (Date.now() - this.lastHeartbeat.getTime()) / 1000;
    
    if (secondsSinceHeartbeat > 5) {
      this.onConnectionChange(false);
    } else {
      this.onConnectionChange(true);
    }
  }
}
```

### PWA Install Lifecycle (V11)

```
┌───────────────────────────────┐
│  User Visits Site             │
│  Service Worker Registered    │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Browser Evaluates Install    │
│  Eligibility (HTTPS, manifest,│
│  SW, engagement heuristics)   │
└────────┬──────────────────────┘
         │
    ┌────┴────┐
    │Eligible?│
    └────┬────┘
         │
    ┌────┴─────┐
    │   YES    │   NO
    ▼          ▼
┌───────┐  ┌───────────┐
│ Next  │  │ No Prompt │
└───┬───┘  └───────────┘
    │
    ▼
┌───────────────────────────────┐
│  beforeinstallprompt Event    │
│  Fired by Browser             │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Check localStorage:          │
│  - Previously dismissed?      │
│  - Previously installed?      │
└────────┬──────────────────────┘
         │
    ┌────┴────┐
    │ Show?   │
    └────┬────┘
         │
    ┌────┴─────┐
    │   YES    │   NO
    ▼          ▼
┌───────┐  ┌────────┐
│ Next  │  │ Hide   │
└───┬───┘  └────────┘
    │
    ▼
┌───────────────────────────────┐
│  Show PWAInstallPrompt Banner │
│  "Install TriageIQ" Button    │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  User Clicks Install          │
│  Trigger deferredPrompt.prompt()│
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  Native Browser Install Dialog│
│  User Accepts/Declines        │
└────────┬──────────────────────┘
         │
    ┌────┴────┐
    │Accepted?│
    └────┬────┘
         │
    ┌────┴─────┐
    │   YES    │   NO
    ▼          ▼
┌───────┐  ┌──────────────┐
│Install│  │ Save Dismiss │
│ App   │  │ to localStorage
└───┬───┘  └──────────────┘
    │
    ▼
┌───────────────────────────────┐
│  Hide PWAInstallPrompt Banner │
│  Save installed = true         │
└────────┬──────────────────────┘
         │
         ▼
┌───────────────────────────────┐
│  App Runs in Standalone Mode  │
│  (No browser chrome)          │
└───────────────────────────────┘
```

**Service Worker Caching Strategy**:
```typescript
// Cache-first for static assets
self.addEventListener('fetch', (event) => {
  if (event.request.url.includes('/static/')) {
    event.respondWith(
      caches.match(event.request).then((response) => {
        return response || fetch(event.request);
      })
    );
  }
  // Network-only for Firestore (no caching)
  else if (event.request.url.includes('firestore.googleapis.com')) {
    event.respondWith(fetch(event.request));
  }
});
```

---

## Design System Implementation (V0)

### Tailwind v4 Theme Configuration

**src/index.css** (Enhanced with Design Tokens)
```css
@import "tailwindcss";

@theme {
  /* ===== Color Palette ===== */
  
  /* Primary Action Color */
  --color-action-blue: #0B5FA5;
  --color-action-blue-hover: #094a84;
  --color-action-blue-active: #073863;
  
  /* Neutral Greys (Primary UI Colors) */
  --color-grey-50: #F9FAFB;
  --color-grey-100: #F3F4F6;
  --color-grey-200: #E5E7EB;
  --color-grey-300: #D1D5DB;
  --color-grey-400: #9CA3AF;
  --color-grey-500: #6B7280;
  --color-grey-600: #4B5563;
  --color-grey-700: #374151;
  --color-grey-800: #1F2937;
  --color-grey-900: #111827;
  
  /* Triage Colours (Badge Use Only) */
  --color-triage-l1: #D32F2F; /* Critical/Immediate - Red */
  --color-triage-l2: #F57C00; /* Emergency - Orange */
  --color-triage-l3: #FBC02D; /* Urgent - Yellow */
  --color-triage-l4: #388E3C; /* Semi-Urgent - Green */
  --color-triage-l5: #1976D2; /* Non-Urgent - Blue */
  
  /* Bed Status Colours (Always Labeled) */
  --color-bed-free: #2E7D32;
  --color-bed-occupied: #C62828;
  --color-bed-held: #8A94A0;
  
  /* Semantic Colors */
  --color-success: #10B981;
  --color-warning: #F59E0B;
  --color-error: #EF4444;
  --color-info: #3B82F6;
  
  /* ===== Typography ===== */
  --font-family-sans: 'Inter', system-ui, -apple-system, sans-serif;
  --font-size-base: 16px;
  --line-height-base: 1.5;
  
  /* Font Sizes */
  --font-size-xs: 0.75rem;   /* 12px */
  --font-size-sm: 0.875rem;  /* 14px */
  --font-size-base: 1rem;    /* 16px */
  --font-size-lg: 1.125rem;  /* 18px */
  --font-size-xl: 1.25rem;   /* 20px */
  --font-size-2xl: 1.5rem;   /* 24px */
  --font-size-3xl: 1.875rem; /* 30px */
  --font-size-4xl: 2.25rem;  /* 36px */
  
  /* ===== Spacing ===== */
  --spacing-1: 0.25rem;  /* 4px */
  --spacing-2: 0.5rem;   /* 8px */
  --spacing-3: 0.75rem;  /* 12px */
  --spacing-4: 1rem;     /* 16px */
  --spacing-5: 1.25rem;  /* 20px */
  --spacing-6: 1.5rem;   /* 24px */
  --spacing-8: 2rem;     /* 32px */
  --spacing-10: 2.5rem;  /* 40px */
  --spacing-12: 3rem;    /* 48px */
  --spacing-16: 4rem;    /* 64px */
  
  /* ===== Border Radius ===== */
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-full: 9999px;
  
  /* ===== Shadows ===== */
  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  
  /* ===== Z-Index Layers ===== */
  --z-index-base: 0;
  --z-index-dropdown: 1000;
  --z-index-sticky: 1020;
  --z-index-fixed: 1030;
  --z-index-modal-backdrop: 1040;
  --z-index-modal: 1050;
  --z-index-toast: 1060;
  
  /* ===== Touch Targets ===== */
  --touch-target-min: 44px;
  
  /* ===== Focus Ring ===== */
  --focus-ring-width: 2px;
  --focus-ring-offset: 2px;
  --focus-ring-color: var(--color-action-blue);
}

/* Dark Mode Overrides */
@media (prefers-color-scheme: dark) {
  @theme {
    --color-grey-50: #111827;
    --color-grey-100: #1F2937;
    --color-grey-200: #374151;
    --color-grey-300: #4B5563;
    --color-grey-400: #6B7280;
    --color-grey-500: #9CA3AF;
    --color-grey-600: #D1D5DB;
    --color-grey-700: #E5E7EB;
    --color-grey-800: #F3F4F6;
    --color-grey-900: #F9FAFB;
  }
}

/* Reduced Motion */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}

/* Focus Visible (Keyboard Navigation) */
*:focus-visible {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}
```

### Component Styling Guidelines

**Flat Design Principles**:
- 1px borders, no shadows except for modals/dropdowns
- 6–8px border radius (never >12px)
- No gradients, glass effects, or neumorphism
- High contrast text (≥4.5:1 for normal, ≥3:1 for large)

**Color Usage Rules**:
- **Action Blue** (`#0B5FA5`): Primary buttons, links, focus rings
- **Neutral Greys**: Everything else (backgrounds, text, borders)
- **Triage Colours**: ONLY on triage badges with text labels
- **Bed Colours**: ONLY with accompanying text or icon

**Typography**:
- Font: Inter (via Google Fonts or self-hosted)
- Base size: 16px
- Line height: 1.5
- Minimum touch target: 44px × 44px

**Accessibility**:
- Keyboard navigation for all interactive elements
- Visible focus indicators (2px blue ring with 2px offset)
- ARIA labels for icon-only buttons
- Text alternatives for all non-text content
- Skip-to-content link for screen readers

---

## Security Architecture

### Firestore Security Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    // Helper functions
    function isAuthenticated() {
      return request.auth != null;
    }
    
    function isHospitalStaff() {
      return isAuthenticated() && 
        request.auth.token.email.matches('.*@govhospital\\.in$');
    }
    
    function isValidPIN(caseToken, pin) {
      let link = get(/databases/$(database)/documents/preArrivalLinks/$(caseToken));
      return link.data.pinHash == hashed(pin) &&
        link.data.expiresAt > request.time &&
        (link.data.lockedUntil == null || link.data.lockedUntil < request.time);
    }
    
    // Public contact messages (write-only for public)
    match /contactMessages/{messageId} {
      allow create: if request.resource.data.keys().hasAll(['name', 'topic', 'message', 'consentGiven'])
        && request.resource.data.consentGiven == true;
      allow read: if isHospitalStaff();
      allow update: if isHospitalStaff();
    }
    
    // Public triage submissions (write-only for public)
    match /publicTriageSubmissions/{submissionId} {
      allow create: if request.resource.data.keys().hasAll(['patientName', 'age', 'gender', 'contactNumber', 'chiefComplaint', 'consentGiven'])
        && request.resource.data.consentGiven == true;
      allow read, update: if isHospitalStaff();
    }
    
    // Pre-arrival links (read with valid PIN)
    match /preArrivalLinks/{linkId} {
      allow read: if request.query.caseToken == resource.data.caseToken;
      allow create, update, delete: if isHospitalStaff();
    }
    
    // Patients (staff read/write, limited driver read, limited pre-arrival read)
    match /patients/{patientId} {
      allow read, write: if isHospitalStaff();
      allow read: if isAuthenticated() && 
        request.auth.uid in resource.data.assignedDriverIds;
      // Pre-arrival link read (case identifier, triage, queue only)
      allow get: if exists(/databases/$(database)/documents/preArrivalLinks/$(request.query.linkId))
        && get(/databases/$(database)/documents/preArrivalLinks/$(request.query.linkId)).data.patientId == patientId;
    }
    
    // Ambulances (staff full, drivers update status only)
    match /ambulances/{ambulanceId} {
      allow read, create, delete: if isHospitalStaff();
      allow update: if isHospitalStaff() ||
        (isAuthenticated() && request.auth.uid == resource.data.driverUserId &&
         request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status', 'lastLocationUpdate']));
    }
    
    // Audit log (staff read, system write)
    match /auditLog/{entryId} {
      allow read: if isHospitalStaff();
      allow create: if isHospitalStaff();
    }
    
    // User preferences (own preferences only)
    match /userPreferences/{userId} {
      allow read, write: if isAuthenticated() && request.auth.uid == userId;
    }
    
    // All other collections (staff only)
    match /{document=**} {
      allow read, write: if isHospitalStaff();
    }
  }
}
```

### Authentication Security

**PIN Protection (V1)**:
- PINs hashed with SHA-256 before storage
- Max 3 attempts per link
- 15-minute lockout after 3 failures
- IP address logging (last octet masked for privacy)
- 48-hour expiration

**Session Management (V2)**:
- Firebase Auth token refresh every 1 hour
- Tokens expire after 1 hour of inactivity
- Logout clears all client-side state (localStorage, sessionStorage)
- Domain validation on every protected route

**Rate Limiting**:
- Public form submissions: 5/minute per IP (Firebase App Check)
- PIN attempts: 3/15 minutes per link
- Contact form: 10/hour per IP

---

## Testing Strategy

### Unit Tests

**Service Layer Tests** (`src/services/*.test.ts`)
- PIN hashing and validation
- Domain validation logic
- Escalation timer calculations
- Connection state detection
- Language chip formatting
- Case identifier generation

**Component Tests** (Vitest + React Testing Library)
- PINEntryForm: Input validation, error states
- EscalationTimer: Countdown display, color changes
- LanguageChips: Max display, overflow handling
- OfflineBanner: Timestamp formatting, staleness detection
- PWAInstallPrompt: Show/hide logic, localStorage persistence

### Integration Tests

**Authentication Flow**:
- Email/password login
- Google Sign-In
- Domain validation rejection
- Token refresh
- Logout

**Pre-Arrival Link Flow**:
- PIN entry success
- PIN entry failure (3 attempts)
- Lockout mechanism
- Expiration check

**Offline Mode**:
- Connection loss detection
- Cached data display
- Write action blocking
- Connection restoration

### End-to-End Tests (Playwright)

**Public User Journeys**:
1. Submit contact form
2. Complete self-triage form → Receive case #
3. Access pre-arrival link with PIN
4. View public waiting list

**Staff User Journeys**:
1. Login with hospital email
2. Generate pre-arrival link
3. Receive ambulance arrival modal → Acknowledge
4. Toggle staff view mode
5. Filter patients by language
6. Work offline → Attempt write → See error

**Driver User Journeys**:
1. View assigned cases (anonymized)
2. Update status: Dispatched → Enroute → Arrived

### Accessibility Testing

**Automated (axe DevTools)**:
- Zero violations on all 14 staff views
- Zero violations on 3 public routes
- Color contrast checks (≥4.5:1)
- ARIA attributes validation

**Manual Testing**:
- Keyboard navigation (tab, enter, escape, arrows)
- Screen reader testing (NVDA, JAWS, VoiceOver)
- Focus indicator visibility
- `prefers-reduced-motion` behavior

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Acceptance Criteria Testing Prework

#### V0: Product Rename and Scrub

**1.1 Product name in metadata**
  Thoughts: This is testing that the product name appears correctly in specific metadata locations. We can verify by checking the manifest, HTML meta tags, and package.json contain the correct string. This is a specific example test, not a property across all inputs.
  Classification: EXAMPLE
  Test Strategy: Check specific files contain "Government Hospital TriageIQ"

**1.2 Hospital references in UI**
  Thoughts: This is testing that text displayed to users never contains the full institution name. We can test by rendering all components and searching for banned strings. This is a property across all rendered content.
  Classification: PROPERTY
  Test Strategy: For any rendered component, text content should not contain banned institution names

**2.1 Identity string removal**
  Thoughts: This is testing that searches for specific banned strings return zero matches. This is testing the absence of specific strings across the entire codebase. This is a property—for any file in the repository, it should not contain these strings.
  Classification: PROPERTY
  Test Strategy: For any file in the repository, grep should return zero matches for identity strings

**2.2 Contact details removal**
  Thoughts: This is testing that only 108 and 112 phone numbers remain. Any other phone number format should not appear. This is a property across all text content.
  Classification: PROPERTY
  Test Strategy: For any text content, phone number extraction should only find 108 or 112

#### V1: Pre-Arrival PIN Links

**5.1 Pre-arrival link generation**
  Thoughts: This tests that when Staff generate a link, both a URL and a 6-digit numeric PIN are created. We can test with random patient IDs and verify the format. This is a property.
  Classification: PROPERTY
  Test Strategy: For any valid patient ID, generating a pre-arrival link should produce a URL token and 6-digit numeric PIN

**5.2 PIN entry requirement**
  Thoughts: This tests that accessing a pre-arrival URL without a PIN shows the entry screen, not patient data. This is a specific behavior test.
  Classification: EXAMPLE
  Test Strategy: Visit a valid pre-arrival URL without PIN, verify PIN entry screen appears

**5.3 Valid PIN access**
  Thoughts: This tests the round-trip: generate link with PIN, enter correct PIN, gain access. For any valid case, this should work.
  Classification: PROPERTY
  Test Strategy: For any generated pre-arrival link, entering the correct PIN should grant access to case data

**5.4 Invalid PIN handling**
  Thoughts: This tests that incorrect PINs are rejected and increment a counter. After 3 failures, the link locks. This is a property about state changes.
  Classification: PROPERTY
  Test Strategy: For any pre-arrival link, entering 3 invalid PINs should lock the link for 15 minutes

**5.7 PIN access logging**
  Thoughts: This tests that all PIN attempts are logged. For any PIN entry (success or failure), an audit log entry should be created.
  Classification: PROPERTY
  Test Strategy: For any PIN access attempt, an audit log entry with timestamp and outcome should be created

**5.8 Data minimization**
  Thoughts: This tests that pre-arrival link views show only allowed fields (case ID, triage, queue), never patient name, MRN, age, complaint. This is a property about what data is exposed.
  Classification: PROPERTY
  Test Strategy: For any pre-arrival link view, rendered content should contain only case identifier, triage level, queue position, and estimated wait—no personal identifiers

#### V2: Firebase Authentication

**6.1 Firebase Auth integration**
  Thoughts: This is testing that the Firebase SDK is integrated. This is an integration test, not a property.
  Classification: INTEGRATION
  Test Strategy: Verify Firebase Auth SDK is initialized and configured

**6.2 Protected route redirection**
  Thoughts: This tests that unauthenticated access to staff routes redirects to login. For any staff route and unauthenticated user, redirect should occur.
  Classification: PROPERTY
  Test Strategy: For any staff route, an unauthenticated request should redirect to /login

**6.3 Hospital domain verification**
  Thoughts: This tests that emails matching the hospital domain pattern grant access, others don't. This is a property about domain validation.
  Classification: PROPERTY
  Test Strategy: For any email address, authentication should succeed if and only if the domain matches the hospital pattern

**6.6 Logout behavior**
  Thoughts: This tests that logout clears auth state and redirects. This is a specific example test.
  Classification: EXAMPLE
  Test Strategy: After logout, verify auth state is cleared and user is redirected to homepage

**6.8 User info display**
  Thoughts: This tests that the authenticated user's email and role appear in the Header. For any authenticated staff user, this should be visible.
  Classification: PROPERTY
  Test Strategy: For any authenticated staff user, the Header should display their email and role badge

#### V3: Live Driver Location

**7.2 Driver anonymization**
  Thoughts: This tests that drivers see only the case identifier format "Case #A1234", never personal identifiers. For any case accessed by a driver, this should hold.
  Classification: PROPERTY
  Test Strategy: For any driver view of a patient case, displayed content should contain only the case identifier—no name, MRN, age, gender, complaint, or triage level

**7.4 Driver view fields**
  Thoughts: This tests that specific fields are displayed (pickup, destination, ETA, ambulance). This is a property about which fields are shown.
  Classification: PROPERTY
  Test Strategy: For any driver case view, rendered content should include pickup location, destination, estimated arrival time, and ambulance assignment

**7.7 Driver status updates**
  Thoughts: This tests that drivers can update status via buttons. For any valid status transition, the update should succeed.
  Classification: PROPERTY
  Test Strategy: For any driver's assigned case, updating status from Dispatched→Enroute or Enroute→Arrived should succeed and persist

**7.8 Driver audit logging**
  Thoughts: This tests that all driver status updates are logged. For any status change, an audit entry should exist.
  Classification: PROPERTY
  Test Strategy: For any driver status update, an audit log entry with driver ID, case token, old status, new status, and timestamp should be created

#### V4: Ambulance Arrival Modal

**8.1 Modal trigger timing**
  Thoughts: This tests that the modal appears within 3 seconds of ambulance arrival. This is a performance property with a time bound.
  Classification: PROPERTY
  Test Strategy: For any ambulance status change to "Arrived", all authenticated staff should see the modal within 3 seconds

**8.2 Modal content**
  Thoughts: This tests that the modal displays specific fields. For any arrival, these fields should be present.
  Classification: PROPERTY
  Test Strategy: For any ambulance arrival modal, displayed content should include case identifier, ambulance call sign, referring facility, and arrival timestamp

**8.8 Multiple arrivals queuing**
  Thoughts: This tests that simultaneous arrivals are queued with 2-second spacing. This is a property about sequential display.
  Classification: PROPERTY
  Test Strategy: For any set of N simultaneous arrivals, modals should be shown sequentially with 2-second intervals between dismissals

#### V5: Escalation Timers

**9.1 Timer display condition**
  Thoughts: This tests that timers appear when escalation criteria are met per engine rules. For any patient meeting criteria, the timer should display.
  Classification: PROPERTY
  Test Strategy: For any patient whose triage level and timestamp meet engine escalation criteria, an escalation timer should be visible on their triage card

**9.2 Timer format**
  Thoughts: This tests the format of countdown display. For any remaining time value, the format should be correct.
  Classification: PROPERTY
  Test Strategy: For any escalation timer, the display format should be "Xh Ym" if >1 hour remaining, or "Ym Xs" if ≤1 hour remaining

**9.5 Timer updates**
  Thoughts: This tests that timers update every 30 seconds. For any displayed timer, it should refresh at this interval.
  Classification: PROPERTY
  Test Strategy: For any displayed escalation timer, the countdown value should decrease every 30 seconds

**9.7 Engine immutability**
  Thoughts: This tests that the src/engine/ directory remains unchanged. This is a property about code integrity.
  Classification: PROPERTY
  Test Strategy: For any code change during V0-V12, git diff --stat src/engine should show zero modifications

#### V6: Public Self-Triage Form

**10.3 Form submission**
  Thoughts: This tests that valid form data creates a Firestore document. For any valid submission, a document should be created.
  Classification: PROPERTY
  Test Strategy: For any valid self-triage form submission, a document should be created in publicTriageSubmissions collection with correct fields

**10.4 Confirmation with case ID**
  Thoughts: This tests that successful submission returns a case identifier. For any successful submission, a case ID should be generated.
  Classification: PROPERTY
  Test Strategy: For any successful self-triage submission, a case identifier in format "Case #A####" should be generated and displayed

**10.5 Client-side validation**
  Thoughts: This tests that required fields show errors when missing. For any missing required field, an error should appear.
  Classification: PROPERTY
  Test Strategy: For any self-triage form with missing required fields, submission should be blocked and inline errors should be displayed

#### V7: Public Waiting List

**11.2 Public waiting list content**
  Thoughts: This tests that only allowed fields are displayed (case IDs, triage levels, positions, wait times). No personal identifiers. This is a property about data exposure.
  Classification: PROPERTY
  Test Strategy: For any public waiting list entry, displayed content should include only case identifier, triage level badge with text label, queue position, and estimated wait time—no names, ages, or complaints

**11.4 Auto-update frequency**
  Thoughts: This tests that the list updates every 60 seconds. This is a property about refresh intervals.
  Classification: PROPERTY
  Test Strategy: For any public waiting list view, Firestore listeners should fire and UI should update every 60 seconds

**11.6 Sorting order**
  Thoughts: This tests that cases are sorted by triage priority then arrival time. For any set of cases, the order should be correct.
  Classification: PROPERTY
  Test Strategy: For any public waiting list, displayed cases should be sorted by triage level (L1 first) and within each level by arrival time (oldest first)

#### V8: Staff View Toggle

**12.2 Public view masking**
  Thoughts: This tests that enabling public view hides patient names, MRNs, complaints, and medical details. For any patient data, these fields should be masked.
  Classification: PROPERTY
  Test Strategy: For any patient data displayed with public view enabled, names, MRNs, complaints, and medical details should be replaced with case identifiers

**12.3 Case identifier replacement**
  Thoughts: This tests that identifying information is replaced with case identifiers. For any patient in public view, the case identifier should appear instead of personal data.
  Classification: PROPERTY
  Test Strategy: For any patient displayed in public view mode, the case identifier should be shown and no personal identifiers should be visible

**12.7 Firestore rule independence**
  Thoughts: This tests that the view toggle is client-side only and doesn't affect security rules. This is a property about security boundary separation.
  Classification: PROPERTY
  Test Strategy: For any staff view toggle state change, Firestore security rules should remain unchanged and enforce the same access controls

#### V9: Language Preference Chips

**13.2 Language chip display**
  Thoughts: This tests that patient language preferences appear as chips on triage cards. For any patient with language preferences, chips should display.
  Classification: PROPERTY
  Test Strategy: For any patient record with language preferences, the triage card should display language chips using 2-letter ISO codes

**13.4 Chip overflow handling**
  Thoughts: This tests that >3 languages shows first 2 + "+N more". For any patient with >3 languages, this format should appear.
  Classification: PROPERTY
  Test Strategy: For any patient with more than 3 language preferences, the triage card should display the first 2 language chips and a "+N more" indicator

**13.6 Language filter functionality**
  Thoughts: This tests that the language filter correctly filters the patient list. For any selected language, only patients with that preference should appear.
  Classification: PROPERTY
  Test Strategy: For any language filter selection, the displayed patient list should include only patients with that language preference

#### V10: Offline Mode

**10.1 Offline detection**
  Thoughts: This tests that offline mode is detected within 5 seconds of connectivity loss. This is a property with a time bound.
  Classification: PROPERTY
  Test Strategy: For any network connectivity loss, the platform should detect offline mode and display the offline banner within 5 seconds

**10.4 Staleness indicator**
  Thoughts: This tests that cached data >5 minutes old shows a warning indicator. For any stale data section, the indicator should appear.
  Classification: PROPERTY
  Test Strategy: For any cached data section older than 5 minutes, a staleness indicator with amber warning icon and last sync timestamp should be displayed

**10.5 Write action blocking**
  Thoughts: This tests that all write actions are disabled when offline. For any write operation, it should be blocked.
  Classification: PROPERTY
  Test Strategy: For any write action attempted while offline, the action should be blocked with greyed-out buttons and "Offline" tooltip

**10.7 Reconnection recovery**
  Thoughts: This tests that connectivity restoration removes the banner and re-enables writes within 10 seconds. This is a property with a time bound.
  Classification: PROPERTY
  Test Strategy: For any network connectivity restoration, the offline banner should be dismissed and write actions should be re-enabled within 10 seconds

#### V11: PWA Install

**15.1 Manifest validity**
  Thoughts: This is testing that the manifest.json has required fields. This is a schema validation test.
  Classification: EXAMPLE
  Test Strategy: Validate manifest.json contains all required fields with correct values

**15.4 Install prompt trigger**
  Thoughts: This tests that clicking "Install TriageIQ" triggers the browser prompt. This is a specific interaction test.
  Classification: EXAMPLE
  Test Strategy: When beforeinstallprompt event is captured, clicking install button should trigger native browser prompt

**15.6 Asset caching**
  Thoughts: This tests that static assets are cached by the service worker. For any static asset, it should be retrievable offline.
  Classification: PROPERTY
  Test Strategy: For any static asset (HTML, CSS, JS, fonts, icons), after first load, it should be accessible offline via service worker cache

#### V12: Cleanup Sweep

**16.1 Console log removal**
  Thoughts: This tests that console.log statements are removed from production code except in specific locations. This is a property about code cleanliness.
  Classification: PROPERTY
  Test Strategy: For any file in src/ (except error handlers and audit service), no console.log, console.warn, or console.debug statements should exist

**16.4 Unused code removal**
  Thoughts: This tests that all unused imports, variables, and functions are removed. For any file, there should be no unused declarations.
  Classification: PROPERTY
  Test Strategy: For any TypeScript file, ESLint and TypeScript compiler should report zero unused imports, variables, or functions

**16.9 Build success**
  Thoughts: This is testing that the build completes successfully with constraints. This is an integration test with specific output requirements.
  Classification: INTEGRATION
  Test Strategy: npm run build should complete with zero errors, zero warnings, and main chunk ≤500KB gzipped

### Property Reflection

After reviewing all properties identified above, I note the following consolidations:

**Redundancies to Resolve:**

1. **Properties 5.3 (Valid PIN access) and 5.8 (Data minimization)** can be combined: Valid PIN entry should grant access to limited case data only.

2. **Properties 7.2 (Driver anonymization) and 7.4 (Driver view fields)** can be combined: Driver views should show only specific non-identifying fields.

3. **Properties 11.2 (Public waiting list content) and 11.6 (Sorting order)** are distinct—one tests content, one tests order. Keep separate.

4. **Properties 12.2 (Public view masking) and 12.3 (Case identifier replacement)** are logically redundant—both test that personal data is replaced with case identifiers. Combine into one property.

5. **Properties 10.5 (Write action blocking) and 10.7 (Reconnection recovery)** test opposite states of the same feature. Keep separate as they validate different transitions.

After reflection, I will consolidate redundant properties in the final section below.

### Property 1: Repository Identity Scrubbing

*For any* file in the repository (source code, documentation, configuration, HTML, metadata), a case-insensitive search for hospital identity strings (institution names, addresses, phone numbers other than 108/112, email addresses, map coordinates) *should* return zero matches.

**Validates: Requirements 2.1, 2.2**

### Property 2: UI Hospital Reference Restriction

*For any* rendered component or page, displayed text content *should not* contain the full institution name or specific location identifiers, referring only to "Government Hospital" or "the Government Hospital".

**Validates: Requirements 1.2**

### Property 3: Pre-Arrival Link Round-Trip

*For any* valid patient ID, generating a pre-arrival link *should* produce a unique URL token and a 6-digit numeric PIN, and entering the correct PIN *should* grant access to limited case data (case identifier, triage level, queue position, estimated wait time) *without* exposing patient name, MRN, age, or complaint.

**Validates: Requirements 5.1, 5.3, 5.8**

### Property 4: PIN Lockout Mechanism

*For any* pre-arrival link, entering 3 consecutive invalid PINs *should* lock the link for 15 minutes, preventing further access attempts during the lockout period.

**Validates: Requirements 5.4**

### Property 5: PIN Access Audit Trail

*For any* PIN access attempt (success or failure), an audit log entry *should* be created containing timestamp, outcome, case token, and anonymized IP address.

**Validates: Requirements 5.7**

### Property 6: Protected Route Authentication

*For any* staff-only route, an unauthenticated request *should* redirect to the login page.

**Validates: Requirements 6.2**

### Property 7: Hospital Domain Validation

*For any* email address used for authentication, access to staff features *should* be granted if and only if the email domain matches the configured hospital domain pattern.

**Validates: Requirements 6.3**

### Property 8: Authenticated User Display

*For any* authenticated staff user, the application Header *should* display their email address and role badge.

**Validates: Requirements 6.8**

### Property 9: Driver View Anonymization

*For any* patient case accessed through the driver view, displayed content *should* include only the case identifier, pickup location, destination, estimated arrival time, and ambulance assignment—*never* patient name, MRN, age, gender, complaint, or triage level.

**Validates: Requirements 7.2, 7.3, 7.4**

### Property 10: Driver Status Update Audit

*For any* driver status update (Dispatched→Enroute→Arrived), an audit log entry *should* be created containing driver identifier, case token, old status, new status, and timestamp.

**Validates: Requirements 7.8**

### Property 11: Ambulance Arrival Notification

*For any* ambulance status change to "Arrived", all authenticated staff users *should* see the ambulance arrival modal within 3 seconds, containing case identifier, ambulance call sign, referring facility, and arrival timestamp.

**Validates: Requirements 8.1, 8.2**

### Property 12: Multiple Arrival Queueing

*For any* set of N simultaneous ambulance arrivals, modals *should* be displayed sequentially with 2-second intervals between dismissals.

**Validates: Requirements 8.8**

### Property 13: Escalation Timer Display

*For any* patient whose triage level and timestamp meet the escalation criteria defined in `src/engine/rules.ts`, an escalation timer *should* be displayed on their triage card with format "Xh Ym" (if >1 hour remaining) or "Ym Xs" (if ≤1 hour remaining).

**Validates: Requirements 9.1, 9.2**

### Property 14: Timer Countdown Updates

*For any* displayed escalation timer, the countdown value *should* decrease and refresh every 30 seconds.

**Validates: Requirements 9.5**

### Property 15: Triage Engine Immutability

*For any* code changes made during V0-V12 implementation, running `git diff --stat src/engine` *should* show zero modifications.

**Validates: Requirements 9.7, 1.4**

### Property 16: Self-Triage Form Submission

*For any* valid self-triage form submission containing all required fields, a document *should* be created in the Firestore `publicTriageSubmissions` collection, and a case identifier in format "Case #A####" *should* be generated and displayed to the submitter.

**Validates: Requirements 10.3, 10.4**

### Property 17: Self-Triage Form Validation

*For any* self-triage form with missing required fields, submission *should* be blocked and inline error messages *should* be displayed for each invalid field.

**Validates: Requirements 10.5**

### Property 18: Public Waiting List Content Restriction

*For any* entry on the public waiting list, displayed content *should* include only case identifier, triage level badge with text label, queue position, and estimated wait time—*never* patient names, ages, or complaints.

**Validates: Requirements 11.2, 11.3**

### Property 19: Public Waiting List Sorting

*For any* public waiting list, displayed cases *should* be sorted first by triage priority (L1 highest) and second by arrival time (oldest first) within each priority level.

**Validates: Requirements 11.6**

### Property 20: Public Waiting List Auto-Update

*For any* public waiting list view, Firestore real-time listeners *should* fire and the UI *should* update every 60 seconds.

**Validates: Requirements 11.4**

### Property 21: Staff View Data Masking

*For any* patient data displayed when staff view toggle is enabled (public view mode), personal identifiers (names, MRNs, complaints, medical details) *should* be replaced with case identifiers.

**Validates: Requirements 12.2, 12.3**

### Property 22: Staff View Security Independence

*For any* staff view toggle state change, Firestore security rules *should* remain unchanged and continue to enforce the same access controls (client-side masking only).

**Validates: Requirements 12.7**

### Property 23: Language Chip Display

*For any* patient record with language preferences, the triage card *should* display language chips using 2-letter ISO codes (e.g., HI, EN, TE), showing a maximum of 3 chips with a "+N more" indicator if more than 3 languages are selected.

**Validates: Requirements 13.2, 13.4**

### Property 24: Language Filter Accuracy

*For any* language filter selection on the Patients page, the displayed patient list *should* include only patients who have that language in their preferences.

**Validates: Requirements 13.6**

### Property 25: Offline Mode Detection

*For any* network connectivity loss, the platform *should* detect offline mode within 5 seconds and display a persistent offline banner stating "OFFLINE MODE: Viewing cached data from [timestamp]".

**Validates: Requirements 14.1, 14.2**

### Property 26: Staleness Indicator Threshold

*For any* cached data section that is older than 5 minutes, a staleness indicator with amber warning icon and tooltip showing last sync timestamp *should* be displayed.

**Validates: Requirements 14.4**

### Property 27: Offline Write Blocking

*For any* write action (create, update, delete) attempted while offline, the action *should* be blocked with greyed-out buttons displaying an "Offline" tooltip.

**Validates: Requirements 14.5**

### Property 28: Reconnection Recovery

*For any* network connectivity restoration after offline mode, the offline banner *should* be dismissed and write actions *should* be re-enabled within 10 seconds.

**Validates: Requirements 14.7**

### Property 29: Service Worker Asset Caching

*For any* static asset (HTML, CSS, JavaScript, fonts, icons, manifest), after the first load, it *should* be accessible offline via the service worker cache.

**Validates: Requirements 15.6**

### Property 30: Console Log Removal

*For any* file in the `src/` directory (excluding error handlers and audit service), no `console.log`, `console.warn`, or `console.debug` statements *should* exist in production code.

**Validates: Requirements 16.1**

### Property 31: Unused Code Removal

*For any* TypeScript file, ESLint and the TypeScript compiler *should* report zero unused imports, unused variables, and unused functions.

**Validates: Requirements 16.4**

---

## Implementation Phases

### Phase 1: V0 Foundation (Design System + Rebrand)

**Duration**: 3 days

**Deliverables**:
1. `docs/DESIGN_SYSTEM.md` created with flat design rules
2. Tailwind v4 `@theme` tokens in `src/index.css`
3. Product rename to "Government Hospital TriageIQ" in all metadata
4. All identity strings removed (hospital names, addresses, contacts, map)
5. Contact page redesigned as form-only
6. `src/engine/` unchanged (verified with git diff)

**Success Criteria**:
- Zero search matches for banned identity strings
- Design system document reviewed and approved
- Design tokens applied to at least 3 existing components
- Contact form writes to Firestore successfully

### Phase 2: V1-V2 Authentication + Pre-Arrival Links

**Duration**: 4 days

**Deliverables**:
1. Firebase Auth integration with email/password + Google Sign-In
2. Protected routes with hospital domain validation
3. Pre-arrival link generation with PIN hashing
4. PIN entry form with lockout mechanism
5. Case status view (read-only, anonymized)
6. Firestore security rules for public write, staff read

**Success Criteria**:
- Staff can log in with hospital email, non-staff rejected
- Staff can generate pre-arrival links with 6-digit PINs
- Public users can access case status after valid PIN entry
- 3 failed PIN attempts lock link for 15 minutes
- All PIN attempts logged to audit collection

### Phase 3: V3-V4 Driver Views + Ambulance Arrival

**Duration**: 3 days

**Deliverables**:
1. Driver view route with anonymized case display
2. Driver status update buttons (Dispatched→Enroute→Arrived)
3. Ambulance arrival modal with notification sound
4. Modal queueing for multiple arrivals (2s spacing)
5. Acknowledgment actions (Triage, View Queue, Dismiss)

**Success Criteria**:
- Drivers see only "Case #A1234" format, no personal data
- Driver status updates persist and trigger modal for staff
- Modal appears within 3s of arrival status change
- Multiple arrivals queued sequentially
- Dismissed arrivals appear in Header notification list

### Phase 4: V5-V6 Escalation Timers + Public Triage

**Duration**: 3 days

**Deliverables**:
1. Escalation timer calculation using engine rules (read-only)
2. Timer component with 30s updates, color coding
3. Settings toggle for timer visibility (Firestore preference)
4. Public self-triage form at `/public/triage`
5. Form validation and Firestore submission
6. Confirmation screen with case ID and queue estimate

**Success Criteria**:
- Timers display "Xh Ym" format, update every 30s
- Timers turn amber at ≤5 minutes, red at overdue
- `src/engine/` unchanged (verified with git diff)
- Public can submit triage forms without login
- Submissions create Firestore documents with case IDs

### Phase 5: V7-V8 Public Waiting List + Staff Toggle

**Duration**: 3 days

**Deliverables**:
1. Public waiting list at `/public/waiting`
2. Auto-update every 60s via Firestore listeners
3. English/Hindi language toggle for triage labels
4. Staff view toggle in Header (sessionStorage)
5. Public view banner and data masking logic
6. `usePublicViewMode` hook for consistent masking

**Success Criteria**:
- Public list shows only case IDs, triage badges, positions, wait times
- List sorted by triage (L1 first) then arrival time
- Large-format display (≥24px font, high contrast)
- Staff can toggle between public and private views
- Personal data replaced with case identifiers in public view

### Phase 6: V9-V10 Language Chips + Offline Mode

**Duration**: 4 days

**Deliverables**:
1. Multi-select language field in patient intake (12 languages)
2. Language chips component with 2-letter codes
3. Language filter in Patients page header
4. Connection monitor context with Firestore state
5. Offline banner with timestamp
6. Staleness indicators (>5 min threshold)
7. Write action blocking when offline

**Success Criteria**:
- Language chips display on triage cards (max 3 + overflow)
- Tooltip shows full language name on hover
- Language filter correctly filters patient list
- Offline mode detected within 5s of connectivity loss
- Cached data displayed read-only with staleness warnings
- Write actions re-enabled within 10s of reconnection

### Phase 7: V11-V12 PWA + Cleanup

**Duration**: 3 days

**Deliverables**:
1. Valid `manifest.json` with TriageIQ branding
2. Service worker registration for static asset caching
3. PWA install prompt banner in Header
4. `beforeinstallprompt` event handling
5. All `console.log` statements removed (except error handlers)
6. All `TODO`/`FIXME`/`HACK` comments removed
7. All unused imports/variables/functions removed
8. Final accessibility audit (axe DevTools, zero violations)
9. Final build (zero errors, zero warnings, ≤500KB gzipped)

**Success Criteria**:
- PWA installable from browser
- Static assets load offline after first visit
- Install prompt appears when eligible, hides after install/dismiss
- ESLint + TypeScript compile with zero errors
- Accessibility audit passes on all 14 staff + 3 public routes
- Production build succeeds with size constraints met

---

## Deployment Considerations

### Environment Variables

**Frontend (.env)**:
```bash
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_FIRESTORE_DATABASE_ID=
VITE_HOSPITAL_EMAIL_DOMAIN=govhospital.in
VITE_PUBLIC_TRIAGE_RATE_LIMIT=5
VITE_PIN_MAX_ATTEMPTS=3
VITE_PIN_LOCKOUT_MINUTES=15
VITE_PRE_ARRIVAL_EXPIRY_HOURS=48
VITE_OFFLINE_STALENESS_THRESHOLD_MINUTES=5
```

**Backend (.env)** (Unchanged by this feature):
```bash
DATABASE_URL=sqlite:///./hospital.db
SECRET_KEY=
CORS_ORIGINS=http://localhost:5173,https://triageiq.govhospital.in
```

### Firebase Configuration

**Firestore Database**: Create database with ID matching `VITE_FIREBASE_FIRESTORE_DATABASE_ID`

**Authentication Providers**:
- Email/Password: Enabled
- Google Sign-In: Enabled with authorized domains

**Security Rules**: Deploy `firestore.rules` from repository

**Indexes**: Create composite indexes for:
- `patients`: (triageLevel, arrivalTime)
- `auditLog`: (timestamp DESC)
- `publicTriageSubmissions`: (reviewed, submittedAt)

**Rate Limiting**: Enable Firebase App Check for public routes

### CDN and Performance

**Static Assets**:
- Host on Firebase Hosting or Vercel
- Enable HTTP/2 and compression
- Set cache headers: `max-age=31536000` for hashed assets

**Service Worker**:
- Cache HTML, CSS, JS, fonts, icons, manifest
- Network-first for Firestore API calls
- Stale-while-revalidate for images

**Bundle Optimization**:
- Code splitting by route
- Lazy load non-critical components
- Tree shake unused Tailwind classes
- Minify and compress (gzip + brotli)

---

## Monitoring and Observability

### Key Metrics

**Authentication (V2)**:
- Login success rate
- Domain validation rejections
- Average session duration
- Token refresh failures

**Pre-Arrival Links (V1)**:
- Links generated per day
- PIN success rate
- Lockout incidents
- Expiration count

**Ambulance Arrivals (V4)**:
- Modal display latency (target: <3s)
- Acknowledgment rate
- Dismissed arrivals count

**Offline Mode (V10)**:
- Offline detection time (target: <5s)
- Average offline duration
- Write attempts blocked count
- Reconnection recovery time (target: <10s)

**PWA Install (V11)**:
- Install prompt shown count
- Install acceptance rate
- Service worker cache hit rate

### Error Tracking

**Firestore Errors**:
- Permission denied errors (security rules)
- Quota exceeded warnings
- Connection timeout errors

**Authentication Errors**:
- Invalid credentials
- Domain validation failures
- Token expiration errors

**Public Form Errors**:
- Contact form submission failures
- Triage form submission failures
- Rate limit exceeded errors

### Audit Logging

**Logged Events**:
- Authentication (login, logout, failed attempts)
- Pre-arrival link access (PIN success/failure, lockout)
- Driver status updates
- Ambulance arrivals (acknowledgment, dismissal)
- Offline periods (start, end, affected user)
- Staff view toggle changes
- Escalation timer settings changes

**Retention**: 90 days (configurable)

---

## Risks and Mitigations

### Technical Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Firebase quota exceeded | Medium | High | Monitor read/write quotas; implement client-side caching; alert at 80% threshold |
| PIN brute force | Low | High | 3-attempt lockout; PIN hashing; IP logging; 48-hour expiration |
| Offline data staleness | High | Medium | Persistent banner; staleness indicators at 5 min; disable writes |
| Service worker cache conflict | Medium | Medium | Version hash in cache keys; automatic updates with refresh prompt |
| Multiple arrival modal spam | Low | Medium | 2-second queuing; dismissible; Header notification list |
| Escalation timer battery drain | Low | Low | 30-second updates; CSS animations; `prefers-reduced-motion` |

### Operational Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Staff view toggle left enabled | Medium | High | Reset on login; prominent banner; audit log; session storage |
| Ambulance arrival sound disabled | Medium | Medium | Settings toggle; visual modal; Header notifications |
| Public form spam | Medium | Medium | Rate limiting (5/min per IP); Firebase App Check; CAPTCHA (future) |
| Language chip overflow on mobile | Low | Low | Max 3 chips; "+N more" indicator; ellipsis on card titles |
| `src/engine/` accidentally modified | Low | High | Pre-commit git hook; explicit checklist items; automated test |

### Security Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Pre-arrival link interception | Medium | High | Separate PIN delivery; 15-min lockout; 48-hour expiration; audit log |
| Non-staff domain bypass | Low | High | Server-side domain validation; Firestore security rules; token inspection |
| Driver view personal data leak | Low | High | Firestore security rules; anonymization at service layer; audit tests |
| Offline mode stale data decisions | High | Medium | Prominent banner; staleness indicators; disable writes; staff training |

---

## Open Questions and Future Enhancements

### Deferred to Post-V12

1. **Push notifications** for ambulance arrivals (requires service worker messaging)
2. **Background sync** for offline write queue (requires service worker background sync API)
3. **Geolocation tracking** for ambulances (requires GPS permission and real-time updates)
4. **Multi-language full UI** (beyond Hindi/English toggle on public waiting list)
5. **CAPTCHA** on public forms (requires reCAPTCHA or hCaptcha integration)
6. **QR code generation** for pre-arrival links (requires QR library)
7. **SMS integration** for PIN delivery (requires Twilio or similar service)
8. **Print-ready pre-arrival cards** (requires print stylesheet and layout)
9. **Driver mobile app** (requires React Native or similar)
10. **Advanced analytics dashboard** (beyond basic counts and charts)

### Design Decisions Requiring Validation

1. **PIN length**: 6 digits chosen for balance of memorability and security—validate with security team
2. **Offline staleness threshold**: 5 minutes chosen—validate with clinical staff
3. **Escalation timer update frequency**: 30 seconds chosen for battery—validate with staff
4. **Public waiting list refresh**: 60 seconds chosen—validate with public display use case
5. **Ambulance arrival modal spacing**: 2 seconds chosen—validate with staff response time

---

## Conclusion

This design document provides a comprehensive architecture for implementing all thirteen groups (V0–V12) of the v2-live-arrival-access-security feature. The design maintains the existing triage engine as an immutable component, builds on the current React 19 + Firebase stack, and delivers:

- **V0**: A flat, accessible design system and complete hospital identity scrub
- **V1**: PIN-protected pre-arrival links for public case tracking
- **V2**: Firebase Authentication with hospital domain validation
- **V3**: Anonymized driver views for ambulance personnel
- **V4**: Real-time ambulance arrival modal notifications
- **V5**: Escalation timers on triage cards (read-only engine integration)
- **V6**: Public self-triage form for pre-arrival symptom collection
- **V7**: Public waiting list display for waiting areas
- **V8**: Staff view toggle for public/private mode
- **V9**: Language preference chips on triage cards
- **V10**: Offline mode with staleness indicators and write blocking
- **V11**: PWA install prompts and service worker caching
- **V12**: Final cleanup sweep for production readiness

All components are designed with accessibility, security, and offline-first principles. The 31 correctness properties provide comprehensive validation coverage across all feature groups.

---

**Document Version**: 1.0  
**Author**: AI Agent  
**Date**: [Current]  
**Status**: Ready for Review
