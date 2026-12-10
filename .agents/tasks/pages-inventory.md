# Pages & Views Inventory — Government Hospital

## Summary

The application is far larger than the 14 views listed in AGENTS.md: the router in `src/App.tsx` defines **three route families** — public website pages (`PublicLayout`), a staff portal (`/staff/*`, behind `ProtectedRoute` + `StaffLayout`), scoped role portals (`/portal/*`), plus standalone pages (emergency intake, login, kiosk display, system pages). In total there are **~19 staff views, ~19 public/legal pages, 3 role portals, 4 patient app pages, and 5 standalone/system pages**, all routed from `src/App.tsx` (route table comment block, lines 1–55). All data is demo/mock data served via `HospitalContext` (queue/bed/transfer state) and `C5DataContext` (clinical docs, users, readmissions, telemetry), backed by `src/data/mockData.ts` and `src/data/c5SeedData.ts`.

Navigation: the staff portal sidebar is defined in `src/layouts/StaffLayout.tsx` (an inline `Sidebar` component, lines ~40+) grouped into sections — Command & Patients, Bed & Network Capacity, Flow & Clinical Workflow, Governance & Audit — filtered per role via `canAccessTab` from `src/config/roles.ts`. A legacy duplicate sidebar also exists at `src/components/common/Sidebar.tsx`. Public pages use `PublicLayout`; portals use `PortalLayout`.

Brand/intro: `src/components/brand/Intro.tsx` exports `Intro` (a full-screen animated loading screen: forest-green radial gradient, SVG medical emblem, calligraphic wordmark, 2.8s auto-dismiss, Esc/click to skip) and `IntroGate`, which wraps the router in `App.tsx` and shows the intro once per browser session (`sessionStorage 'intro-seen'`), skipped when `prefers-reduced-motion` or `?autostart=1`.

---

## Staff Portal Views (`/staff/*` — StaffLayout + ProtectedRoute)

All below were read from `src/components/views/`.

### OverviewPage — `/staff` (index)
Route table calls it "Command Centre". Dashboard aggregating the whole hospital: KPI tiles (patients, beds, alerts), hourly inflow chart (`InflowChart`) and forecast chart (`ForecastChart` from `HOURLY_INFLOW_DATA`/`FORECAST_DATA`), an "Operational Alert Rail", "Capacity by Care Level", "Live Queue Snapshot", and "Recent Activity Trail". Hospital identity block from `GH_OFFICIAL_INFO` (`src/data/hospitalInfo.ts`). Read-only summary; actions are navigation into other tabs.

### PatientsPage — `/staff/patients`
"Patients Roster": searchable/filterable list of inpatients (filters: search term, department, acuity, status) with vitals badges (heart rate, SpO₂ flags). Shows data source meta (live/local), refresh, and a "new triage" action that routes to `/staff/triage`; selecting a patient opens the shared `PatientDrawer` via `setSelectedPatientId`.

### TriagePage — `/staff/triage` (largest view, 58 KB)
"Nurse Triage Console — Single-Patient Assessment". Multi-step form: (1) patient intake, history & vitals (preset demo cases), symptom tagging matched from a fixed lexicon `SYMPTOM_LEXICON` with optional `fetchGeminiExtraSymptomTags` (via `src/services/triageApi.ts`), running the deterministic `runTriagePipeline` (`src/services/triageEngine.ts`); (2) triage console output with suggested priority, medicine interaction check, and clinician confirm/override (`handleSaveDecision(mode: 'confirm' | 'override')`). Advisory only — the nurse decides.

### DoctorConsolePage — `/staff/doctor`
Doctor's queue and visit workspace. Shows assigned queue (or all for Admin), consultation notes editor (`handleSaveNotes`), structured medicine rows (`handleAddMedicineRow`), discharge summary creation (`handleCreateSummary`), and a list of issued discharge summaries. Reads patients/visits/care plans from `C5DataContext`.

### CareCoordinatorPage — `/staff/care-coordinator`
Readmission outreach worklist. Left list of readmission tasks (`c5Readmissions`); right panel to log a follow-up call (`handleLogCall` with status + note) and book a follow-up appointment with a demo doctor (`handleBookFollowUp`). Shows redacted triage summaries via `redactTriageInternalsForCoordinator` (coordinators see less clinical detail than clinicians).

### BedBoardPage — `/staff/bed-board`
"Bed Board & Inpatient Ward Telemetry": grid of beds filterable by ward, status, care level, and equipment. Staff can update a bed's status through an editing popover (`handleApplyStatusChange`, e.g. Available → Cleaning → Occupied). Live bed feed with source meta and refresh.

### BedFinderPage — `/staff/bed-finder`
"Intelligent Local Bed Finder & Match Engine": specify required care level, specialty, equipment, availability; matches local beds via `matchLocalBeds` (`src/services/hospitalLogic.ts`) and lets staff reserve a bed (`handleReserve` → `reserveBed`). If nothing matches, it hands off to the partner hospitals page with prefilled criteria (navigates to `/staff/partner-hospitals` with `state.prefillCriteria`).

### PartnerHospitalsPage — `/staff/partner-hospitals`
"Regional Partner Hospital Network & Capacity Grid": cards of partner hospitals (all fictional demo data) with capacity, distance, transport modes. Staff initiate an inter-hospital transfer request (`handleInitiateTransfer` → `handleConfirmTransferSubmit` via `createTransferRequest`), with criteria prefillable from Bed Finder.

### QueuesPage — `/staff/queues`
"Hospital Patient Queues & Service Stage Control": per-queue token lists (OPD, triage fast-track, ambulance dispatch) with actions: call next patient into station, mark in-progress, complete consultation, cancel/void token (`handleCancelToken`), plus issuing new synthetic tokens (`handleCreateToken` via `handleOpenAddModal`). Also a priority triage visits panel and ambulance dispatch queue. Confirmation modals for stage transitions.

### LabWorkflowPage — `/staff/lab-workflow`
"Diagnostic Laboratory Pipeline & Bottleneck Monitor": three-stage kanban (Sample Collection → Processing → Reporting) of lab samples with bottleneck flags; staff advance a sample's stage (`advanceLabSampleStage`). Live queue-service feed with refresh.

### TransfersPage — `/staff/transfers`
"Inter-Hospital Patient Transfer Coordination": filterable list of transfer requests by status (Pending Review, Accepted, In-Transit, Completed, Declined/Cancelled); staff update transfer status via `updateTransferStatus`, subject to role permissions.

### AlertsPage — `/staff/alerts`
"Hospital Operations Alerts & Incident Resolution": filterable alert feed (severity, category). Actions: acknowledge, assign, resolve (`acknowledgeAlert`, `assignAlert`, `resolveAlert`), plus deep-links into the relevant tab for context.

### AnalyticsPage — `/staff/analytics`
"Hospital Patient Flow Analytics & Capacity Forecasts": KPI cards, "Hourly Inflow & Admission Velocity" and "Departmental Throughput & Wait Times" charts, and an interactive "Triage Strategy Simulation" driven by `runSimulation` in `src/modules/analytics/simulationEngine.ts` (configurable arrival rates).

### AdminUsersPage — `/staff/admin-users`
"Users & Roles": admin editor for C5 user profiles (role, linked patient IDs, active flag — `handleSaveUser`) and doctor profile placeholder replacement (name, department, schedule slots — `handleSaveDoctor`). Backed by `useC5Data`.

### ModelMonitorPage — `/staff/model-monitor`
"Triage model" governance: weekly assessment counts, clinician override totals/rates and reasons, abstention rate, acuity-level drift warning, rules recorded, override log, and triage telemetry runs — mixing static demo figures and `modelMonitorMetrics`/`c5Triage`/`c5Overrides` from `C5DataContext`.

### RulesPage — `/staff/rules`
"TriageIQ Rules Engine — Safety Controls & Validation": lists deterministic triage rules R01–R13 (from `src/engine/ruleMetadata.ts` and `src/engine/model.json`), the asymmetric cost matrix, and abstention conditions. Admin can run per-rule validation tests, edit the clinical review date, and print the rule sheet. Read-only for Nurse/Doctor, hidden for other roles.

### AuditLogPage — `/staff/audit-log`
"Clinical Governance & Decision Support Audit Trail": merged audit log from `HospitalContext` and normalized `C5DataContext` entries, filterable by role/action/search, with CSV export (`handleExportCSV`).

### SettingsPage — `/staff/settings`
"Hospital Network Configuration & Integration Gateways": hospital identity info, simulated integration feeds (live-feed toggle `setIsLiveFeedOnline`, surge-mode scenario trigger and baseline reset), a clinical role permissions matrix for the active role, and a data-retention section with a typed-confirmation patient data delete (`handleFinalDelete` requires typing "DELETE").

### WaitingDisplayPage — `/display` (standalone, not under /staff)
Full-screen kiosk for the waiting room: clock, now-serving token numbers by queue, hospital contact info, and fullscreen toggle (`toggleFullscreen`); read-only for the public. Registered in the route table as `/display`.

---

## Role Portals (`/portal/*` — ProtectedRoute + PortalLayout)

### PatientPortalPage — `/portal/patient`
Patient home: appointments, care-plan documents, medicine adherence status (`AdherenceStatus` from `c5DomainLogic`), personal alerts and triage history from `C5DataContext`, scoped to the logged-in user.

### CaregiverPortalPage — `/portal/caregiver`
For users linked to patients (`linkedPatientIds`): shows linked patients' adherence logs and caregiver alerts (`buildCaregiverAlert`-style data), read-only monitoring.

### HealthWorkerPortalPage — `/portal/health-worker`
ASHA/ANM workspace: household registry (`c5Households`, upsert households) and an advisory "Companion" triage checker running `runTriagePipeline` in the field for pre-visit prioritization (advisory only).

---

## Patient App Pages (`/app/*` — ProtectedRoute, standalone)

### AppointmentsPage — `/app/appointments`
Book appointments with DEMO doctors sorted by distance (`haversineKm`), generated slots, book/cancel, and download of the appointment confirmation (`src/services/appointmentService.ts`).

### CarePlanPage — `/app/careplan` (`src/modules/careplan/`)
Care-plan generator with template verification (`buildTemplatePlan`, `verifyPlan`, readability grading), optional AI rewrite that must verify against the template, and a printable "fridge sheet" (print stylesheet).

### MedSafetyPage — `/app/medsafety` (`src/modules/medsafety/`)
Medicine safety check: drug resolution, drug–drug interaction and renal (eGFR)/pregnancy alerts from `src/data/drugs.json` + `interactions.json` — explicitly DEMO data, advisory only.

### MedicinesPage — `/app/medicines` (`src/modules/adherence/`)
Medication adherence tracker: dose schedule generation, taken/missed classification, adherence percentage, insights and caregiver alerts, persisted in localStorage (`gh-medicines` etc.).

---

## Public Pages (`PublicLayout`)

- **LandingPage — `/`** (`src/pages/LandingPage.tsx`): marketing-style home page (hero, "how it works" steps, services, footer) with emergency call-to-action and staff login link.
- **AboutPage — `/about`**: mission and 3-step explanation of how smart triage works (advisory emphasis).
- **DepartmentsPage — `/departments`** and **DepartmentDetailPage — `/departments/:id`**: demo department directory with doctor counts; detail page lists that department's demo doctors.
- **DoctorsPage — `/doctors`**: searchable/filterable demo doctor directory.
- **ContactPage — `/contact`**: validated contact form (name, email, message, consent) with success state.
- **FAQsPage — `/faqs`**: searchable, categorized FAQ accordion (`src/data/faqData.ts`) with schema.org JSON-LD.
- **TrackPage — `/track/:code`** (in `src/pages/StaticPages.tsx`): public tracking of an emergency case by code.
- **SitemapPage — `/sitemap`**: links to all public pages.
- **Legal pages** (`src/pages/legal/`, LegalLayout): **TermsPage** `/terms`, **PrivacyPage** `/privacy`, **DisclaimerPage** `/disclaimer` (medical disclaimer: decision support only), **CookiePolicyPage** `/cookies`, **AccessibilityPage** `/accessibility`, **GrievancePage** `/grievance`, **PatientRightsPage** `/patient-rights`. All static policy text with `[To be confirmed]` placeholders.

## Standalone / System Pages

- **EmergencyPage — `/emergency`**: 4-step emergency intake for a stressed caller (severity → location with GPS/consent and OSM pin → minimal registration → confirm with case code and share link); offline-save and retry; advisory severity.
- **StaffLoginPage — `/staff/login`**: Firebase Google popup sign-in plus demo username→role mapping (`ROLE_BY_KEYWORD`), then role-based redirect via `getDefaultRouteForRole`.
- **System pages** (`src/pages/system/`): **NotFoundPage** `*` (search + quick links), **ForbiddenPage** `/403`, **OfflinePage** `/offline` (what works offline; retry), **MaintenancePage** `/maintenance`.

---

## Evidence

- Route table and all route paths: `src/App.tsx` (header comment lines 1–55 and `<Routes>` block).
- Staff sidebar sections, labels, badges, role filtering: `src/layouts/StaffLayout.tsx` (inline `Sidebar`, `TAB_TO_ROUTE`) and legacy `src/components/common/Sidebar.tsx` (uses `canAccessTab`, `GH_OFFICIAL_INFO`).
- Intro gate: `src/components/brand/Intro.tsx` (`IntroGate`, `SESSION_KEY = 'intro-seen'`, autostart and reduced-motion handling).
- View functionality: handlers/headings extracted from each file in `src/components/views/` (see per-section citations of `handle*` functions and section titles).
- App/portal pages: header doc-comments (`P12`, `P14`, `P16`, `P17`) in `src/pages/AppointmentsPage.tsx` and `src/modules/*/`.
- Data sources: `src/context/HospitalContext.tsx` (patients, beds, queues, transfers, alerts, audit) and `src/context/C5DataContext.tsx` (c5Users, c5Doctors, c5Readmissions, c5Triage, c5Queue, c5Visits, modelMonitorMetrics, c5Households).
- Triage engine: `src/services/triageEngine.ts` (`runTriagePipeline`, `SYMPTOM_LEXICON`), Gemini tag augmentation via `src/services/triageApi.ts`.
- Bed matching: `src/services/hospitalLogic.ts` (`matchLocalBeds`).
- Rules metadata: `src/engine/ruleMetadata.ts`, `src/engine/model.json`.

## Conclusions & Recommendations

1. **AGENTS.md is stale.** The folder map lists 14 views and no public pages, portals, or `/app` modules, but the app has 19 staff views plus ~40 other routes. The documentation's "hospital product only" framing also no longer matches the public marketing-style landing page. Recommendation: regenerate the AGENTS.md folder map (or derive it) to include `src/pages/`, `src/modules/`, `src/layouts/`, and the five extra views (AdminUsersPage, ModelMonitorPage, RulesPage, DoctorConsolePage, CareCoordinatorPage).
2. **Duplicate sidebar implementations.** `src/components/common/Sidebar.tsx` and the inline Sidebar in `StaffLayout.tsx` both define nav sections; the views receive `onNavigateTab`-style optional props with router fallbacks (e.g. `AlertsPage`, `PatientsPage`, `BedFinderPage`), suggesting the legacy prop-drilling sidebar is dead code kept for compatibility. Recommendation: confirm which is rendered (StaffLayout's), then remove the legacy one in a `refactor:` commit.
3. **No dedicated build/test note needed changes**: this was a read-only inventory; no code was modified.
