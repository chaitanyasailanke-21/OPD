# Requirements Document

## Introduction

**v2-live-arrival-access-security** is a thirteen-group (V0–V12) redesign of the Government Hospital platform around live ambulance arrival, public account-free access links, and hardened security. This document specifies requirements for all thirteen groups: V0 (rebrand and design system), V1 (pre-arrival PIN links), V2 (Firebase authentication), V3 (live driver location), V4 (ambulance arrival modal), V5 (escalation timers), V6 (public triage form), V7 (public waiting list), V8 (staff view toggle), V9 (language chips), V10 (offline mode), V11 (PWA install), and V12 (cleanup sweep).

The product is renamed **Government Hospital TriageIQ**. All hospital identity details are scrubbed. Pre-arrival links use numeric PIN protection sent separately via SMS or print. Driver screens show only anonymized patient identifiers (Case #A1234 format). Offline mode provides read-only cached data with staleness warnings. The triage engine in `src/engine` (rules R01–R13, escalate-only, abstention) must not be modified by any task.

**Technology Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + Firebase Auth/Firestore + FastAPI backend (untouched for this feature).

---

## Glossary

- **TriageIQ**: Short form of the product name "Government Hospital TriageIQ". Used in titles, manifests, and metadata.
- **Platform**: The Government Hospital TriageIQ web application (frontend and backend).
- **Staff**: Clinical and administrative users authenticated via Firebase Auth with verified hospital email domains.
- **Public_User**: Any visitor accessing public pages or PIN-protected pre-arrival links without authentication.
- **Driver**: Ambulance personnel accessing anonymized patient tracking screens.
- **Identity_String**: Any scrub target: "Arundhathi", "Dundigal", "Hyderabad", "Telangana", "Institute of Medical Sciences", hospital address, phone (except 108/112), email, or map coordinates.
- **Contact_Message**: A Firestore `contactMessages` document from the public contact form (name, topic, message, consent, timestamps).
- **Design_Tokens**: Tailwind v4 `@theme` CSS variables in `src/index.css` defining color palette, spacing, and typography.
- **Triage_Colours**: L1 `#D32F2F`, L2 `#F57C00`, L3 `#FBC02D`, L4 `#388E3C`, L5 `#1976D2` — used only on triage badges.
- **Bed_Colours**: free `#2E7D32`, occupied `#C62828`, held `#8A94A0` — always paired with text or icon label.
- **Action_Blue**: The single accent `#0B5FA5` for primary actions and visible focus rings.
- **Pre_Arrival_Link**: A shareable URL allowing Public_Users to access a specific patient case using a numeric PIN.
- **PIN**: Six-digit numeric code sent separately via SMS or print, required to access Pre_Arrival_Links.
- **Case_Identifier**: Anonymized patient reference in format "Case #A1234" (no names, MRN, age, or complaint).
- **Escalation_Timer**: Visual countdown showing time remaining before triage level escalates per engine rules.
- **Offline_Mode**: Read-only state with cached Firestore data and staleness timestamp warnings.
- **Staleness_Indicator**: UI element showing last-sync timestamp when cached data exceeds freshness threshold.
- **Language_Chip**: Inline UI element displaying patient's preferred language(s) on triage cards and detail views.
- **Ambulance_Arrival_Modal**: Full-screen notification shown to Staff when an ambulance reports arrival.
- **Self_Triage_Form**: Public-facing questionnaire for pre-arrival symptom collection without authentication.
- **Public_Waiting_List**: Anonymized queue display accessible without login for waiting area displays.
- **Staff_View_Toggle**: UI control allowing Staff to preview public-facing display modes.
- **Service_Worker**: PWA component handling offline asset caching and install eligibility.

---

## Requirements

### Requirement 1: Product rename to Government Hospital TriageIQ (V0)

**User Story:** As the product owner, I want the product renamed to "Government Hospital TriageIQ" and the hospital referred to only as "the Government Hospital", so the platform is generic and not tied to any named institution.

#### Acceptance Criteria

1. THE Platform SHALL display the product name "Government Hospital TriageIQ" in the browser tab title, meta description, Open Graph tags, and any PWA manifest, replacing all occurrences of "Government Hospital Institute of Medical Sciences & Hospital" or similar.
2. THE Platform SHALL refer to the hospital only as "the Government Hospital" (or "Government Hospital") in all user-visible text, never by any proper institution name.
3. THE Repository package name in `package.json` SHALL be `government-hospital-triageiq` (or an equivalent TriageIQ-branded slug) instead of `react-example`.
4. THE Platform SHALL NOT modify any file under `src/engine/` while performing the rename; a post-change `git diff --stat src/engine` SHALL show zero changes.

### Requirement 2: Scrub all hospital identity details (V0)

**User Story:** As the product owner, I want every hospital name, address, phone, email, and map pin removed from the repository, so no institution can be identified from the product.

#### Acceptance Criteria

1. WHEN a whole-repo case-insensitive search (source, `src/config/hospital.ts`, `src/data/hospitalInfo.ts`, FAQs, legal pages, README, docs, `index.html`, meta and Open Graph tags, backend descriptions and seed data, package names, PWA manifest) is run for "Arundhathi", "Dundigal", "Hyderabad", "Telangana", "Institute of Medical Sciences", any hospital address, any phone number, any email address, and any hospital map coordinates, THEN THE Search SHALL return zero matches.
2. THE Platform SHALL retain only hospital name ("Government Hospital"), departments, and settings in `src/config/hospital.ts` and `src/data/hospitalInfo.ts`. Address, contacts, website, accreditation landmark, campus, and media-location fields SHALL be deleted.
3. THE Platform SHALL allow only the numbers 108 and 112 to appear as phone numbers anywhere in the repository and built output.
4. THE Platform SHALL remove the embedded OpenStreetMap iframe, any Leaflet map rendering of the hospital, and any map pin from all public pages, footers, FAQs, and legal pages.
5. Doctor appointment distance sorting MAY continue to use internal numeric coordinates for calculation, but THE UI SHALL never render a hospital address, place name, or pin from those coordinates.
6. All demo people, ambulances, and partner entries SHALL remain clearly synthetic (DEMO) with no real brand names or personal contact details.

### Requirement 3: Contact page becomes a form-only message page (V0)

**User Story:** As a member of the public, I want to send the hospital a message through a simple form, so I can raise a question or grievance without any contact details being published.

#### Acceptance Criteria

1. THE Contact_Page SHALL present only a message form with fields: name (required), topic (required, selected from a fixed list), message (required), and a consent statement with a required checkbox.
2. THE Contact_Page SHALL NOT display an address, phone number, email address, opening hours, or map.
3. WHEN the form is submitted with valid input, THE Platform SHALL write a Contact_Message to the Firestore `contactMessages` collection readable only by Staff.
4. WHEN any required field is missing or invalid, THE Contact_Page SHALL show inline field-level error messages and SHALL NOT call Firestore.
5. WHEN the Firestore write fails, THE Contact_Page SHALL show a recoverable error state with a retry action and log the failure.
6. THE Public_Footer on all public pages SHALL show only legal links and the line "Emergency: 108 or 112".
7. Legal pages that previously listed a grievance contact SHALL instead say "Use the contact form".

### Requirement 4: Design system foundation (V0)

**User Story:** As a developer, I want a written design system and matching Tailwind tokens created once in V0, so every later task group uses the same visual language.

#### Acceptance Criteria

1. THE Platform SHALL create `docs/DESIGN_SYSTEM.md` codifying: Action_Blue `#0B5FA5` for actions and focus; neutral greys for everything else; Triage_Colours used only on triage badges; Bed_Colours always paired with text or icon label.
2. THE Design_System SHALL mandate flat design: 1px borders, 6–8px radius, no gradients, no glass effects, no emoji, no stock photos, no marketing phrases.
3. THE Design_System SHALL mandate the Inter font with a 16px base size, 44px minimum touch targets, and text contrast of at least 4.5:1 against the background.
4. THE Design_System SHALL require light and dark mode, keyboard navigation, mobile support down to 320px, and respect for `prefers-reduced-motion`.
5. THE Platform SHALL define Design_Tokens in `src/index.css` as Tailwind v4 `@theme` variables so components reference tokens, not raw hex values.
6. Any design skill suggestion that conflicts with these rules (gradients, glass, purple palettes, stock photos, emoji) SHALL be ignored.

### Requirement 5: Pre-arrival PIN-protected links (V1)

**User Story:** As a referring facility or family member, I want to access a patient's triage status using a shareable link protected by a numeric PIN sent separately, so I can track progress without creating an account.

#### Acceptance Criteria

1. WHEN Staff generate a Pre_Arrival_Link for a patient case, THE Platform SHALL create a unique URL containing a case token and SHALL generate a six-digit numeric PIN stored securely in Firestore.
2. THE Platform SHALL provide Staff with both the shareable URL and the PIN in a copyable format, with explicit instructions that the PIN must be transmitted separately (SMS, print, or verbal).
3. WHEN a Public_User visits a Pre_Arrival_Link URL, THE Platform SHALL display a PIN entry screen before revealing any patient information.
4. WHEN a Public_User enters a valid PIN matching the case token, THE Platform SHALL grant read-only access to the patient's triage status, queue position, and estimated wait time for a single session.
5. WHEN a Public_User enters an invalid PIN, THE Platform SHALL show an error message and increment a failed-attempt counter; after three consecutive failures THE Platform SHALL lock the link for 15 minutes.
6. THE Platform SHALL expire Pre_Arrival_Links 48 hours after generation unless the patient is discharged or transferred earlier.
7. THE Platform SHALL log all PIN access attempts (success and failure) with timestamp and anonymized IP address to the Firestore audit collection.
8. THE Platform SHALL NOT display patient name, MRN, age, complaint details, or medical history on Pre_Arrival_Link views — only Case_Identifier, triage level, queue position, and estimated wait.

### Requirement 6: Firebase Authentication for Staff (V2)

**User Story:** As hospital Staff, I want to log in with my hospital email via Firebase Auth, so I can access protected staff views and patient management features securely.

#### Acceptance Criteria

1. THE Platform SHALL integrate Firebase Authentication using email/password and Google Sign-In providers.
2. WHEN a user attempts to access Staff-only routes (Patients, Queues, Triage, Bed Board, Transfers, Lab Workflow, Alerts, Analytics, Audit Log, Settings), THE Platform SHALL redirect unauthenticated users to the login page.
3. THE Platform SHALL verify authenticated users have email addresses matching the configured hospital domain pattern before granting Staff access.
4. WHEN a user logs in with a non-hospital email domain, THE Platform SHALL deny access and display an error message stating "Access restricted to hospital staff".
5. THE Platform SHALL persist authentication state across browser sessions using Firebase Auth persistence.
6. THE Platform SHALL provide a logout action in the Header that clears authentication state and redirects to the public homepage.
7. WHEN Firebase Auth token expires, THE Platform SHALL automatically refresh the token or prompt re-authentication without data loss.
8. THE Platform SHALL display the authenticated user's email and role badge in the Header on all Staff views.

### Requirement 7: Live driver location tracking (V3)

**User Story:** As a Driver, I want to view my assigned patient cases with anonymized identifiers, so I can track my work without seeing confidential medical information.

#### Acceptance Criteria

1. THE Platform SHALL provide a Driver_View accessible via a dedicated route showing assigned ambulance cases.
2. WHEN a Driver accesses an assigned case, THE Platform SHALL display only the Case_Identifier in format "Case #A1234" (alphanumeric sequence generated from patient ID).
3. THE Driver_View SHALL NOT display patient name, MRN, age, gender, complaint, triage level, or any medical information.
4. THE Driver_View SHALL display pickup location (referring facility or address), destination (Government Hospital), estimated arrival time, and ambulance assignment.
5. THE Platform SHALL update Driver_View case status in real-time when dispatch, enroute, or arrival events occur.
6. WHEN an ambulance reports arrival at the hospital, THE Platform SHALL trigger the Ambulance_Arrival_Modal (Requirement 8) for Staff and update the case status visible to the Driver.
7. THE Platform SHALL allow Drivers to update case status (Dispatched → Enroute → Arrived) via simple action buttons.
8. THE Platform SHALL log all Driver status updates to the audit collection with Driver identifier, case token, old status, new status, and timestamp.

### Requirement 8: Ambulance arrival modal for Staff (V4)

**User Story:** As Staff, I want an immediate modal notification when an ambulance arrives with a patient, so I can prepare for patient handoff without manually polling arrival screens.

#### Acceptance Criteria

1. WHEN an ambulance status changes to "Arrived" in Firestore, THE Platform SHALL display the Ambulance_Arrival_Modal to all authenticated Staff users within 3 seconds.
2. THE Ambulance_Arrival_Modal SHALL display the Case_Identifier, ambulance call sign, referring facility, estimated triage level (if pre-triage performed), and arrival timestamp.
3. THE Ambulance_Arrival_Modal SHALL provide action buttons: "Acknowledge & Triage", "View Queue", and "Dismiss".
4. WHEN Staff click "Acknowledge & Triage", THE Platform SHALL navigate to the Triage Page with the arrived case pre-selected and close the modal.
5. WHEN Staff click "View Queue", THE Platform SHALL navigate to the Queues Page and close the modal.
6. WHEN Staff click "Dismiss", THE Platform SHALL close the modal and add the case to a dismissible notification list in the Header.
7. THE Platform SHALL play a notification sound (respecting `prefers-reduced-motion` for audio alternatives) when the modal appears unless the user has disabled notifications in Settings.
8. THE Platform SHALL prevent multiple simultaneous modals by queueing arrivals and showing them sequentially with 2-second spacing.

### Requirement 9: Escalation timers on triage cards (V5)

**User Story:** As Staff, I want to see visual countdown timers on triage cards showing time until automatic escalation, so I can prioritize cases nearing escalation thresholds.

#### Acceptance Criteria

1. WHEN a patient's triage level and timestamp meet the escalation criteria defined in `src/engine/rules.ts`, THE Platform SHALL display an Escalation_Timer on the patient's triage card.
2. THE Escalation_Timer SHALL show remaining time in format "Escalates in: Xh Ym" (hours and minutes) for timers >1 hour, or "Escalates in: Ym Xs" (minutes and seconds) for timers ≤1 hour.
3. WHEN the remaining time is ≤5 minutes, THE Platform SHALL change the timer color to amber (#F57C00) and add a warning icon.
4. WHEN the remaining time reaches zero, THE Platform SHALL change the timer to "ESCALATION DUE" in red (#D32F2F) with a pulsing animation (unless `prefers-reduced-motion` is set).
5. THE Platform SHALL update Escalation_Timers every 30 seconds for all displayed triage cards without requiring page refresh.
6. WHEN an escalation occurs (automatically or manually), THE Platform SHALL remove the timer and update the triage badge to the new level.
7. THE Platform SHALL NOT modify `src/engine/rules.ts` escalation logic; timers display countdown based on existing rules only.
8. THE Platform SHALL allow Staff to toggle timer visibility in Settings with preference persisted per user in Firestore.

### Requirement 10: Public self-triage form (V6)

**User Story:** As a Public_User, I want to complete a triage questionnaire before arriving at the hospital, so I can provide my information in advance and reduce wait time.

#### Acceptance Criteria

1. THE Platform SHALL provide a Self_Triage_Form accessible without authentication at route `/public/triage`.
2. THE Self_Triage_Form SHALL collect: patient name, age, gender, contact number, chief complaint (free text), symptom checklist (multi-select), self-reported pain scale (0-10 slider), arrival method (walk-in, private vehicle, ambulance), and consent checkbox.
3. WHEN a Public_User submits the form with valid input, THE Platform SHALL create a Firestore document in the `publicTriageSubmissions` collection with client timestamp.
4. THE Platform SHALL display a confirmation screen with a generated Case_Identifier and estimated queue position after successful submission.
5. THE Platform SHALL validate required fields client-side and show inline error messages before allowing submission.
6. WHEN Firestore write fails, THE Platform SHALL show a recoverable error with retry action and log the failure.
7. THE Platform SHALL NOT perform automated triage scoring on public submissions; Staff must review and assign official triage level.
8. THE Platform SHALL display a disclaimer stating "This is not a medical assessment. Emergency cases should call 108 or 112 immediately."

### Requirement 11: Public waiting list display (V7)

**User Story:** As a Public_User in the waiting area, I want to view the current queue without login, so I can see my position and estimated wait time.

#### Acceptance Criteria

1. THE Platform SHALL provide a Public_Waiting_List view accessible without authentication at route `/public/waiting`.
2. THE Public_Waiting_List SHALL display only: anonymized Case_Identifiers, triage levels (color-coded badges with text labels), queue positions, and estimated wait times.
3. THE Platform SHALL NOT display patient names, ages, complaints, or any identifying information on the Public_Waiting_List.
4. THE Public_Waiting_List SHALL update automatically every 60 seconds using Firestore real-time listeners.
5. WHEN a case is called for treatment, THE Platform SHALL remove it from the public list within 10 seconds of status change.
6. THE Public_Waiting_List SHALL sort cases by triage priority (L1 highest) and within each level by arrival time (oldest first).
7. THE Platform SHALL display a large-format view optimized for wall-mounted displays with font size ≥24px and high contrast.
8. THE Platform SHALL provide a toggle between English and Hindi text labels (triage levels: "Critical"/"गंभीर", "Urgent"/"तत्काल", etc.).

### Requirement 12: Staff view toggle between public and private (V8)

**User Story:** As Staff, I want to toggle between public waiting list view and full staff dashboard, so I can verify what patients see on displays without logging out.

#### Acceptance Criteria

1. THE Platform SHALL add a Staff_View_Toggle in the Header visible only to authenticated Staff.
2. WHEN Staff enable Public View, THE Platform SHALL hide all patient names, MRNs, complaints, and medical details from triage cards, queue lists, and bed board.
3. THE Staff_View_Toggle SHALL replace identifying information with Case_Identifiers while keeping the same layout and functionality.
4. THE Platform SHALL persist the Public View toggle state in browser sessionStorage (not Firestore) so it resets on new login.
5. THE Platform SHALL display a prominent banner stating "Public View Active" when the toggle is enabled.
6. WHEN Staff disable Public View, THE Platform SHALL immediately restore full patient details for authenticated users.
7. THE Staff_View_Toggle SHALL NOT affect actual data access or Firestore security rules — only client-side display.
8. THE Platform SHALL allow Staff to switch views on any staff route (Patients, Queues, Triage, Bed Board, Transfers).

### Requirement 13: Language preference chips (V9)

**User Story:** As Staff, I want to see a patient's preferred language(s) as inline chips on triage cards, so I can quickly identify language needs without opening full details.

#### Acceptance Criteria

1. THE Platform SHALL add a multi-select language field to the patient intake form with options: Hindi, English, Telugu, Urdu, Tamil, Bengali, Marathi, Gujarati, Kannada, Malayalam, Odia, Punjabi.
2. WHEN a patient record includes language preferences, THE Platform SHALL display them as Language_Chips on triage cards using 2-letter ISO codes (HI, EN, TE, UR, TA, BN, MR, GU, KN, ML, OR, PA).
3. THE Language_Chips SHALL use a neutral grey background (#E5E7EB) with dark text (#1F2937) and 4px radius.
4. THE Platform SHALL display up to 3 language chips per card; if more than 3 languages selected, show first 2 and "+N more" indicator.
5. WHEN Staff hover over a Language_Chip, THE Platform SHALL show a tooltip with the full language name.
6. THE Platform SHALL allow Staff to filter the patient list by language preference using a multi-select dropdown in the Patients Page header.
7. THE Platform SHALL add language preference to the publicly accessible fields in Pre_Arrival_Links (V1) so referring facilities can communicate language needs.
8. THE Platform SHALL default to empty language preference if none selected; absence of chips indicates no preference recorded.

### Requirement 14: Offline mode with read-only cached data (V10)

**User Story:** As Staff, I want to view patient and queue data when the network is unavailable, with clear indicators that the data may be stale, so I can maintain situational awareness during connectivity issues.

#### Acceptance Criteria

1. WHEN network connectivity is lost, THE Platform SHALL detect Offline_Mode within 5 seconds using Firestore's onSnapshot connection state.
2. THE Platform SHALL display a persistent banner at the top of all Staff views stating "OFFLINE MODE: Viewing cached data from [timestamp]".
3. THE Platform SHALL continue displaying cached Firestore data (patients, queues, beds, transfers, labs) in read-only mode.
4. WHEN cached data exceeds 5 minutes old, THE Platform SHALL add a Staleness_Indicator (amber warning icon with tooltip) to each data section showing last sync time.
5. THE Platform SHALL disable all write actions (create patient, update triage, assign bed, submit lab order) with greyed-out buttons and "Offline" tooltip.
6. WHEN a Staff user attempts a write action while offline, THE Platform SHALL show a modal explaining the action will retry when connectivity returns.
7. WHEN network connectivity returns, THE Platform SHALL dismiss the offline banner, re-enable write actions, and refresh all data via Firestore listeners within 10 seconds.
8. THE Platform SHALL log offline periods (start time, end time, affected user) to the audit collection when connectivity returns.
9. THE Platform SHALL NOT queue or buffer offline write attempts — all actions require live connection.

### Requirement 15: PWA install prompt and configuration (V11)

**User Story:** As a user, I want to install Government Hospital TriageIQ as a Progressive Web App, so I can launch it from my home screen like a native app.

#### Acceptance Criteria

1. THE Platform SHALL provide a valid `manifest.json` with name "Government Hospital TriageIQ", short_name "TriageIQ", theme_color "#0B5FA5", background_color "#FFFFFF", display "standalone", and appropriate icons (192x192, 512x512).
2. THE Platform SHALL register a Service_Worker in production builds for offline asset caching and install eligibility.
3. WHEN the browser's install criteria are met, THE Platform SHALL display a custom install prompt banner with "Install TriageIQ" button in the Header.
4. WHEN a user clicks "Install TriageIQ", THE Platform SHALL trigger the browser's native install prompt via the `beforeinstallprompt` event.
5. THE Platform SHALL hide the install prompt banner after successful installation or user dismissal, with preference stored in localStorage.
6. THE Platform SHALL cache static assets (HTML, CSS, JS, fonts, icons) via Service_Worker for offline loading of the app shell.
7. THE Platform SHALL NOT cache API responses or Firestore data in the Service_Worker; Offline_Mode (V10) handles data caching separately.
8. THE Platform SHALL update the Service_Worker automatically when new versions deploy, with a "Refresh" prompt shown to users on active sessions.

### Requirement 16: Cleanup and polish sweep (V12)

**User Story:** As a developer, I want all temporary flags, console logs, placeholder text, and dead code removed, so the codebase is production-ready after all V0-V11 groups ship.

#### Acceptance Criteria

1. THE Platform SHALL remove all `console.log`, `console.warn`, and `console.debug` statements from production code except within error handlers and the audit logging service.
2. THE Platform SHALL remove all `// TODO`, `// FIXME`, `// HACK`, and `// TEMP` comments unless they document intentional future work in a tracked issue.
3. THE Platform SHALL remove all feature flags, mock API toggles, and temporary environment variables introduced during V0-V11 development.
4. THE Platform SHALL remove all unused imports, unused variables, and unused functions flagged by ESLint and TypeScript compiler.
5. THE Platform SHALL remove all placeholder text ("Lorem ipsum", "Test Patient", "Example data") from UI strings, replacing with production-appropriate copy.
6. THE Platform SHALL verify all external dependencies (npm packages) are actively maintained and have no high-severity vulnerabilities per `npm audit`.
7. THE Platform SHALL run the full test suite (`npm test`) with 100% pass rate before marking V12 complete.
8. THE Platform SHALL complete a final accessibility audit with axe DevTools showing zero violations on all 14 staff views and 3 public routes.
9. THE Platform SHALL generate a final build (`npm run build`) with zero errors, zero warnings, and bundle size within acceptable limits (main chunk ≤500KB gzipped).

---

## Non-Functional Requirements

### Performance

1. THE Platform SHALL load the initial page (Time to First Contentful Paint) in ≤2 seconds on 4G mobile connections.
2. THE Platform SHALL update Firestore real-time listeners with new data visible to users within 3 seconds of database changes.
3. THE Platform SHALL maintain 60fps animation performance for all UI transitions on devices with ≥2GB RAM.

### Accessibility

1. THE Platform SHALL meet WCAG 2.1 AA compliance on all 14 staff views and 3 public routes.
2. THE Platform SHALL provide visible focus indicators with ≥3:1 contrast for all interactive elements.
3. THE Platform SHALL support keyboard navigation for all actions (tab, enter, escape, arrow keys).
4. THE Platform SHALL maintain text contrast of ≥4.5:1 for normal text and ≥3:1 for large text (≥18px or ≥14px bold).
5. THE Platform SHALL respect `prefers-reduced-motion` by disabling animations and using instant transitions.
6. THE Platform SHALL provide text alternatives for all non-text content (images, icons, charts).

### Security

1. THE Platform SHALL store no secrets (API keys, database credentials, Firebase config secrets) in client-side code or git repository.
2. THE Platform SHALL enforce Firestore security rules preventing unauthorized reads and writes based on authentication state and user roles.
3. THE Platform SHALL sanitize all user input before display to prevent XSS attacks.
4. THE Platform SHALL enforce HTTPS for all network requests in production builds.
5. THE Platform SHALL expire Firebase Auth tokens after 1 hour of inactivity with automatic refresh on user action.
6. THE Platform SHALL rate-limit Pre_Arrival_Link PIN attempts (3 failures = 15-minute lockout per link).
7. THE Platform SHALL log all authentication events, failed login attempts, and security-sensitive actions to the audit collection.

### Maintainability

1. THE Platform SHALL pass TypeScript compilation with zero errors and zero `any` types in new code.
2. THE Platform SHALL pass ESLint checks with zero errors and zero warnings.
3. THE Platform SHALL maintain test coverage ≥80% for all service layer functions (`src/services/`).
4. THE Platform SHALL document all public APIs and exported functions with JSDoc comments.
5. THE Platform SHALL NOT modify any file under `src/engine/` during V0-V12 implementation; a post-change `git diff --stat src/engine` SHALL show zero changes.

### Compatibility

1. THE Platform SHALL support desktop browsers: Chrome ≥90, Firefox ≥88, Safari ≥14, Edge ≥90.
2. THE Platform SHALL support mobile browsers: Chrome Android ≥90, Safari iOS ≥14.
3. THE Platform SHALL render correctly on viewport widths from 320px (mobile) to 2560px (desktop).
4. THE Platform SHALL provide responsive layouts with breakpoints at 640px, 768px, 1024px, and 1280px.
5. THE Platform SHALL support both light mode and dark mode based on system preference or user toggle.

---

## Acceptance Checklist

### V0: Rebrand and Design System

- [ ] Product renamed to "Government Hospital TriageIQ" in all metadata and UI
- [ ] All Identity_Strings removed (zero search matches for hospital names, addresses, phone/email)
- [ ] Contact page shows form only (no address, phone, email, map)
- [ ] `docs/DESIGN_SYSTEM.md` created with flat design rules and color system
- [ ] Tailwind Design_Tokens defined in `src/index.css`
- [ ] `src/engine/` unchanged (zero git diff)

### V1: Pre-Arrival PIN Links

- [ ] Staff can generate Pre_Arrival_Links with 6-digit PINs
- [ ] Public_Users see PIN entry screen before case access
- [ ] Invalid PIN attempts increment counter; 3 failures = 15-minute lockout
- [ ] Pre_Arrival_Links expire after 48 hours
- [ ] Only Case_Identifier, triage level, queue position, estimated wait displayed (no names/MRN/age/complaint)
- [ ] All PIN access attempts logged to audit collection

### V2: Firebase Authentication

- [ ] Firebase Auth integrated with email/password and Google Sign-In
- [ ] Unauthenticated users redirected to login on staff routes
- [ ] Non-hospital email domains denied access
- [ ] Auth state persists across browser sessions
- [ ] Logout clears auth state and redirects to public homepage
- [ ] User email and role badge displayed in Header

### V3: Live Driver Location

- [ ] Driver_View shows assigned cases with Case_Identifiers only
- [ ] No patient names, MRN, age, gender, complaint, or medical info visible to Drivers
- [ ] Pickup location, destination, ETA, ambulance assignment displayed
- [ ] Real-time status updates (Dispatched → Enroute → Arrived)
- [ ] Driver status changes logged to audit collection

### V4: Ambulance Arrival Modal

- [ ] Ambulance_Arrival_Modal appears within 3 seconds of "Arrived" status
- [ ] Modal shows Case_Identifier, call sign, referring facility, estimated triage, timestamp
- [ ] "Acknowledge & Triage" navigates to Triage Page with case pre-selected
- [ ] "View Queue" navigates to Queues Page
- [ ] "Dismiss" adds case to Header notification list
- [ ] Notification sound plays (respecting `prefers-reduced-motion`)
- [ ] Multiple arrivals queued with 2-second spacing

### V5: Escalation Timers

- [ ] Escalation_Timers displayed on triage cards meeting engine criteria
- [ ] Timer format: "Xh Ym" (>1hr) or "Ym Xs" (≤1hr)
- [ ] Amber color + warning icon when ≤5 minutes remaining
- [ ] "ESCALATION DUE" in red with pulsing animation at zero (unless prefers-reduced-motion)
- [ ] Timers update every 30 seconds
- [ ] Timer removed when escalation occurs
- [ ] `src/engine/rules.ts` unchanged
- [ ] Timer visibility toggle in Settings

### V6: Public Self-Triage Form

- [ ] Self_Triage_Form accessible at `/public/triage` without auth
- [ ] Collects name, age, gender, contact, complaint, symptoms, pain scale, arrival method, consent
- [ ] Creates Firestore document in `publicTriageSubmissions` on valid submission
- [ ] Confirmation screen shows Case_Identifier and estimated queue position
- [ ] Client-side validation with inline error messages
- [ ] Recoverable error on Firestore write failure
- [ ] No automated triage scoring (Staff review required)
- [ ] Disclaimer: "This is not a medical assessment. Emergency cases should call 108 or 112 immediately."

### V7: Public Waiting List

- [ ] Public_Waiting_List accessible at `/public/waiting` without auth
- [ ] Displays only Case_Identifiers, triage levels, queue positions, estimated wait times
- [ ] No patient names, ages, complaints, or identifying info
- [ ] Auto-updates every 60 seconds via Firestore listeners
- [ ] Cases removed within 10 seconds of status change
- [ ] Sorted by triage priority then arrival time
- [ ] Large-format display (≥24px font, high contrast)
- [ ] English/Hindi toggle for text labels

### V8: Staff View Toggle

- [ ] Staff_View_Toggle in Header (Staff only)
- [ ] Public View hides names, MRNs, complaints, medical details
- [ ] Identifying info replaced with Case_Identifiers
- [ ] Toggle state persists in sessionStorage
- [ ] "Public View Active" banner when enabled
- [ ] Full details restored when disabled
- [ ] No impact on Firestore security rules
- [ ] Works on all staff routes

### V9: Language Preference Chips

- [ ] Multi-select language field in patient intake (12 languages)
- [ ] Language_Chips displayed on triage cards (2-letter ISO codes)
- [ ] Grey background (#E5E7EB), dark text (#1F2937), 4px radius
- [ ] Max 3 chips per card; "+N more" indicator if >3
- [ ] Tooltip with full language name on hover
- [ ] Language filter dropdown in Patients Page header
- [ ] Language preference in Pre_Arrival_Links (V1)
- [ ] Empty preference = no chips (not an error state)

### V10: Offline Mode

- [ ] Offline_Mode detected within 5 seconds of connectivity loss
- [ ] Persistent banner: "OFFLINE MODE: Viewing cached data from [timestamp]"
- [ ] Cached data displayed in read-only mode
- [ ] Staleness_Indicator (amber warning) when data >5 minutes old
- [ ] Write actions disabled (greyed buttons, "Offline" tooltip)
- [ ] Modal explanation on attempted write action
- [ ] Offline banner dismissed, write actions re-enabled within 10 seconds of reconnection
- [ ] Offline periods logged to audit collection
- [ ] No queued/buffered write attempts

### V11: PWA Install

- [ ] Valid `manifest.json` with name, short_name, theme_color, icons
- [ ] Service_Worker registered in production builds
- [ ] Custom install prompt banner in Header when eligible
- [ ] "Install TriageIQ" triggers `beforeinstallprompt` event
- [ ] Banner hidden after install or dismissal (localStorage)
- [ ] Static assets cached via Service_Worker
- [ ] API/Firestore data NOT cached in Service_Worker
- [ ] Service_Worker updates automatically with "Refresh" prompt

### V12: Cleanup Sweep

- [ ] All `console.log/warn/debug` removed (except error handlers and audit service)
- [ ] All `// TODO/FIXME/HACK/TEMP` comments removed (unless tracked)
- [ ] All feature flags and mock toggles removed
- [ ] All unused imports, variables, functions removed
- [ ] All placeholder text replaced with production copy
- [ ] All npm dependencies actively maintained, no high-severity vulnerabilities
- [ ] `npm test` 100% pass rate
- [ ] axe DevTools zero violations on all 14 staff views and 3 public routes
- [ ] `npm run build` zero errors, zero warnings, main chunk ≤500KB gzipped

### Cross-Cutting Validation

- [ ] `npm run lint` (TypeScript + ESLint) passes with zero errors
- [ ] `npm run build` completes successfully
- [ ] All 14 staff views and 3 public routes keyboard-navigable
- [ ] All text contrast ≥4.5:1 (normal) or ≥3:1 (large/bold)
- [ ] `prefers-reduced-motion` respected (no auto-play animations)
- [ ] Light and dark mode functional
- [ ] Mobile support verified at 320px, 375px, 414px widths
- [ ] Desktop support verified at 1024px, 1280px, 1920px widths
- [ ] No secrets in client code or committed files
- [ ] `src/engine/` unchanged across all V0-V12 (zero git diff)

---

## Out of Scope

The following are explicitly excluded from v2-live-arrival-access-security:

1. **Backend changes:** FastAPI routes, SQLAlchemy models, database schema, seed data beyond demo entries.
2. **Triage engine logic:** Any modification to `src/engine/` rules, scoring, abstention, or escalation algorithms.
3. **Real hospital data:** No actual hospital identity, contact details, or branded partner integrations.
4. **Marketing content:** No stock photos, emoji, brand illustrations, or promotional copy.
5. **Advanced PWA features:** Push notifications, background sync, or service worker caching of Firestore data.
6. **Multi-language UI:** Full localization beyond Hindi/English toggle on Public_Waiting_List.
7. **Mobile native apps:** iOS/Android app development; PWA install only.
8. **Payment/billing:** No financial transactions or insurance integrations.
9. **Telemedicine:** No video consultations or remote diagnosis features.
10. **EHR integration:** No external Electronic Health Record system connections.
11. **Prescription management:** No medication ordering or pharmacy workflows.
12. **Appointment scheduling:** No calendar-based booking for non-emergency consultations.

---

## Assumptions

1. Firebase project is already configured with Firestore database and Authentication enabled.
2. Hospital email domain pattern is known and configured for Staff authentication.
3. Ambulance dispatch system can update Firestore case status (manual integration acceptable for V0-V12).
4. Network latency between client and Firestore is ≤200ms under normal conditions.
5. Staff devices have modern browsers (Chrome ≥90, Safari ≥14, Firefox ≥88, Edge ≥90).
6. Public waiting area displays have dedicated kiosk browsers or tablets.
7. SMS/print delivery of Pre_Arrival_Link PINs handled outside platform scope.
8. Existing triage engine rules (R01–R13) are correct and require no changes.
9. DEMO data entries are sufficient for development and testing; no production patient data needed.
10. Tailwind CSS v4 `@theme` syntax is compatible with the project's Vite + PostCSS setup.

---

## Dependencies

### External Services

- **Firebase Authentication:** Google Sign-In and email/password providers
- **Firebase Firestore:** Real-time database for patients, queues, beds, transfers, labs, audit logs
- **Firebase Hosting:** Optional for production deployment

### Frontend Libraries

- **React 19:** UI framework
- **TypeScript:** Type safety
- **Vite:** Build tool and dev server
- **Tailwind CSS v4:** Styling with `@theme` tokens
- **lucide-react:** Icons
- **motion (Framer Motion):** Animations

### Development Tools

- **ESLint:** Linting
- **TypeScript Compiler:** Type checking
- **Vitest (assumed):** Unit testing
- **axe DevTools:** Accessibility auditing

### Backend (Untouched)

- **FastAPI:** API framework
- **SQLAlchemy:** ORM
- **SQLite:** Development database
- **pytest:** Backend testing

---

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Firebase quota exceeded during peak load | High | Monitor Firestore read/write quotas; implement client-side caching; alert on 80% threshold |
| Pre_Arrival_Link PINs intercepted in transit | High | Mandate separate PIN delivery channel (SMS, print); implement 15-minute lockout after 3 failures; expire links after 48 hours |
| Offline_Mode data staleness causes clinical decisions on outdated info | Critical | Persistent banner with timestamp; Staleness_Indicator at 5 minutes; disable all write actions; Staff training on offline limitations |
| Staff_View_Toggle accidentally left enabled exposing patient data | High | Reset toggle on login via sessionStorage; prominent "Public View Active" banner; audit log when toggled |
| Ambulance_Arrival_Modal not seen due to browser tab backgrounded | Medium | Notification sound (respecting prefers-reduced-motion); persistent Header notification list for dismissed modals; audit log all arrivals |
| Service_Worker cache prevents critical bug fixes from reaching users | Medium | Automatic service worker updates with "Refresh" prompt; version hash in footer for support verification |
| Language_Chips cause layout overflow on mobile triage cards | Low | Max 3 chips with "+N more" indicator; test at 320px viewport; ellipsis overflow on card titles |
| Escalation_Timers drain battery on mobile devices | Low | Update every 30 seconds (not every second); use CSS animations for pulsing (GPU-accelerated); respect prefers-reduced-motion |
| `src/engine/` accidentally modified during V0-V12 | Medium | Pre-commit git hook checking `git diff --stat src/engine`; explicit V0.4 and V12 checklist items; automated test preventing engine changes |
| Design_System conflicts with AI design skill suggestions | Low | Explicit rule in Requirement 4 to ignore conflicting suggestions; validation script checking for gradients/glass effects in CSS |

---

## Approval and Sign-off

This requirements document must be approved before proceeding to design.md generation in Phase 3.

**Reviewed by:** [Pending]  
**Approved by:** [Pending]  
**Date:** [Pending]

**Change Log:**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | [Current] | AI Agent | Initial comprehensive requirements document covering V0-V12 groups |
