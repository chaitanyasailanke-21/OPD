# PROMPTS — session log

## V0.1 Search results (branch: v2-live-arrival-access-security)

Search scope: all git-tracked files (src, backend, public, docs/specs, README, index.html, package.json, metadata.json, seed data, firestore rules, backend FastAPI description), excluding `.rename-backup/`, `__pycache__`, binaries and lockfiles.
Patterns searched: `Arundhathi`, `Dundigal`, `Hyderabad`, `Telangana`, `Institute of Medical Sciences`, `IMS` (word), `+91`, 10-digit Indian numbers (`[6-9]xxxxxxxxx`), emails, lat/lng coordinates, hotline `+91 80556 67888`, `80556`.

### A. Hospital name / place identifiers

- README.md:1 — `Institute of Medical Sciences & Hospital` (title "Government Hospital Institute of Medical Sciences & Hospital (GH)")
- index.html:6 — `<title>Government Hospital Institute of Medical Sciences &amp; Hospital</title>`
- index.html:7 — meta description "…Government Hospital Institute of Medical Sciences & Hospital (GH)"
- index.html:9 — og:title "Government Hospital Institute of Medical Sciences & Hospital"
- metadata.json:3 — description "…Government Hospital Institute of Medical Sciences & Hospital (GH)"
- security_spec.md:1 — "# Security Specification — Government Hospital Institute of Medical Sciences & Hospital (GH)"
- src/data/hospitalInfo.ts:60 — name: 'Government Hospital Institute of Medical Sciences & Hospital'
- src/data/mockData.ts:15 — name: 'Government Hospital Institute of Medical Sciences & Hospital'
- src/i18n/landing.ts:71 — "…Institute of Medical Sciences & Hospital — a NABH-accredited teaching hospital in Dundigal, Hyderabad…"
- src/i18n/landing.ts:98 — footerCopyright '…Institute of Medical Sciences & Hospital'
- src/components/common/ClinicalFooter.tsx:35 — "Government Hospital Institute of Medical Sciences & Hospital · Synthetic demo data"
- src/pages/StaticPages.tsx:27 — "…authorised clinical staff of Government Hospital Institute of Medical Sciences & Hospital…"
- backend/app/config.py:19 — HOSPITAL_NAME = "Government Hospital Institute of Medical Sciences & Hospital"
- backend/app/main.py:31 — FastAPI description "…Government Hospital Institute of Medical Sciences & Hospital operational coordination system (Demo)"
- backend/seed.py:579 — destination_hospital="Government Hospital Institute of Medical Sciences & Hospital"
- public/images/real/manifest.json:3,10,20,30,40,50,60,70,80 — credit "Photo: Government Hospital Institute of Medical Sciences & Hospital"
- public/images/real/manifest.json:9,69 — alt text naming the Institute
- public/images/real/manifest.json:9,79 — alt text with "Dundigal, Hyderabad" / "Dundigal, Gandi Maisamma, Hyderabad"
- firebase-applet-config.json:6 — firestoreDatabaseId "ai-studio-arundhathihospit-…" (contains `arundhathi`)

### B. 'Dundigal' / 'Hyderabad' / 'Telangana'

- src/config/hospital.ts:41 — campus: 'Dundigal'
- src/config/hospital.ts:44 — location: 'Dundigal, Hyderabad'
- src/config/hospital.ts:56 — label: 'Dundigal, Hyderabad'
- src/data/hospitalInfo.ts:66 — area: 'Dundigal, Gandi Maisamma'
- src/data/hospitalInfo.ts:68 — state: 'Telangana'
- src/data/hospitalInfo.ts:70 — full address 'Beside MLRIT, Dundigal, Gandi Maisamma, Medchal-Malkajgiri District, Telangana 500043'
- src/data/hospitalInfo.ts:71 — landmark 'Beside MLR Institute of Technology (MLRIT), Dundigal'
- src/data/c5SeedData.ts:407 — villageOrWard: 'Dundigal Ward 4'
- src/i18n/landing.ts:71 — "…teaching hospital in Dundigal, Hyderabad…"
- src/layouts/StaffLayout.tsx:186 — "Beside MLRIT, Dundigal, Telangana 500043"
- src/components/brand/Intro.tsx:98 — "Public Healthcare · Dundigal"
- src/components/common/Header.tsx:237 — "GH Dundigal (Main Campus)"
- src/components/common/Sidebar.tsx:246 — "Beside MLRIT, Dundigal, Gandi Maisamma, Telangana 500043"
- src/components/views/OverviewPage.tsx:162 — "Dundigal Medical Campus"
- src/components/views/OverviewPage.tsx:183 — "GH Dundigal"
- src/components/views/SettingsPage.tsx:116 — "GH Dundigal • Official Hospital Profile"
- src/components/views/WaitingDisplayPage.tsx:117 — "GH DUNDIGAL"
- src/components/views/WaitingDisplayPage.tsx:123 — "Beside MLRIT, Dundigal, Telangana 500043"
- src/pages/AboutPage.tsx:10 — "Government Hospital, Dundigal — providing timely…"
- src/pages/AboutPage.tsx:42 — "…established in Dundigal, Telangana. (DEMO DATE)"
- src/pages/ContactPage.tsx:42 — "Dundigal, Medchal-Malkajgiri District"
- src/pages/ContactPage.tsx:43 — "Telangana — 500043"
- src/pages/EmergencyPage.tsx:402 — placeholder "e.g. Beside MLRIT, Dundigal or House number and street"
- src/pages/EmergencyPage.tsx:462 — placeholder "e.g. Shop 12, Main Street, Dundigal or near water tower"
- src/pages/LandingPage.tsx:51 — "Government Hospital · Dundigal"
- src/pages/LandingPage.tsx:59 — "Government Hospital, Dundigal — providing round-the-clock…"
- src/pages/LandingPage.tsx:188 — "Providing 24 × 7 emergency and specialist care in Dundigal, Hyderabad"
- src/pages/legal/GrievancePage.tsx:8 — address block referencing Government Hospital, Dundigal
- src/pages/legal/PrivacyPage.tsx:14 — "Address: Government Hospital, Dundigal, Telangana…"
- src/pages/portals/HealthWorkerPortalPage.tsx:225 — placeholder "e.g., Dundigal Ward 6"
- backend/app/config.py:29 — HOSPITAL_LAT comment "# Dundigal, Hyderabad"
- backend/seed.py:420 — comment "# Hospital: 17.5939, 78.3990 (Dundigal, Hyderabad)"
- backend/seed.py:473 — address_text "Near MLRIT Gate, Dundigal"
- backend/seed.py:541 — address_text "Dundigal village centre"
- .kiro/specs/modules-p11-p24/design.md:12,393,3059,3064,3083,3092,3803 — Dundigal references (incl. coordinates 17.5544, 78.3706 and map pin)
- .kiro/specs/modules-p11-p24/tasks.md:17,64 — Dundigal references
- .kiro/specs/modules-p11-p24/tasks.meta.json:4,447 — Dundigal references

### C. Hospital phone numbers / hotline

- src/pages/EmergencyPage.tsx:68 — `const HOTLINE = ENV_PHONE || '+91 80556 67888';` (used at lines 156, 868, 940, 1046 as tel: links and labels)
- src/pages/EmergencyPage.tsx:673 — placeholder "+91 …"
- src/components/common/Header.tsx:221 — title "Call 24/7 Emergency & Reception (+91 80556 67888)"
- src/data/hospitalInfo.ts:74 — reception: '+91 80556 67888'
- src/data/hospitalInfo.ts:75 — emergencyHotline: '+91 80556 67888'
- src/data/hospitalInfo.ts:76 — ambulance24x7: '108 / +91 80556 67888 (24/7 Available)'
- src/data/mockData.ts:48,65,82,99,116 — contactEmergency: '+91 (040) 555-0192 / -0248 / -0377 / -0481 / -0599' (partner-hospital contacts)
- backend/seed.py:137,144,151,158,165 — partner contact "+91 (040) 555-01xx…"
- backend/seed.py:468,485,502,519,536,553 — patient phone "+91 90000 0000x"
- backend/tests/test_emergency.py:33 — phone "+91 90000 11111"
- backend/tests/test_emergency.py:202 — contact_emergency "+91 (040) 555-0192"
- src/context/C5DataContext.tsx:484 — fallback phone '9876543210'
- src/services/c5DomainLogic.test.ts:192 — maskPhone('+91 98490 12345') (test fixture)
- .kiro/specs/modules-p11-p24/design.md:982,986,2061,2062,2361,3062 — demo phone numbers 9876543210/9876543211, "DEMO PHONE: +91-XXXX-XXXXXX"
- Note: `108` and `112` appear (allowed — national emergency numbers), e.g. src/pages/EmergencyPage.tsx:69 AMBULANCE = '108'.

### D. Email addresses

- src/data/hospitalInfo.ts:77 — email: 'governmenthospital@gmail.com'
- src/pages/ContactPage.tsx:53 — info@governmenthospital.example
- src/pages/legal/GrievancePage.tsx:8 — grievance@governmenthospital.example [Placeholder]
- src/pages/legal/PrivacyPage.tsx:14 — "[Privacy contact — to be confirmed]"
- firestore.rules:40 — admin check against `chaitanyasailanke@gmail.com` (personal real address)
- security_spec.md:11,59 — references `chaitanyasailanke@gmail.com` (personal real address)
- README.md:20-25 — demo accounts @gh.demo (emergency.desk, doctor, nurse, bed.manager, lab.tech, admin)
- backend/README.md:185-190 — same @gh.demo accounts
- backend/app/core/security.py:34,41,48,55,62,69 — @gh.demo demo accounts
- src/server/previewAuthPlugin.ts:37,44,51,58,65,72,82,91,100,109 — @gh.demo demo accounts
- src/data/c5SeedData.ts:23,33,43,53,63,73,83 — @gh.demo demo accounts
- .kiro/specs/modules-p11-p24/design.md:2823,2824,2843,2844,3063,3370 — @governmenthospital.example demo emails

### E. Map coordinates / lat-lng

- backend/app/config.py:29-30 — HOSPITAL_LAT 17.5939, HOSPITAL_LNG 78.3990
- backend/seed.py:420 — comment "Hospital: 17.5939, 78.3990 (Dundigal, Hyderabad)"
- backend/seed.py:424,429,434,439,444 — ambulance lat/lng around Dundigal
- backend/seed.py:472,489,523 — patient live-location lat/lng
- backend/tests/test_emergency.py:39-40 — lat 17.5939 / lng 78.3990
- src/context/C5DataContext.tsx:403-404 — fallback lat 17.5936 / lng 78.4161
- src/data/c5SeedData.ts:98-99,107-108,116-117,125-126,369-370 — doctor/facility lat/lng near Dundigal
- src/pages/ContactPage.tsx:64 — OpenStreetMap embed iframe with marker 17.5544,78.3706 (hospital map pin)
- .kiro/specs/modules-p11-p24/design.md:3083 — position [17.5544, 78.3706] "Dundigal coordinates"

### F. `.rename-backup/` (tracked backup directory — contains all of the above under the OLD "Arundathi" branding)

The tracked `.rename-backup/` tree (e.g. AGENTS.md, HANDOFF.md, .kiro/steering/project.md, .kiro/specs/*, backend/*, src/*) still contains the original "Arundathi Institute of Medical Sciences", "arundathihospital@gmail.com", "info@aims.ac.in", "grievance@aims.ac.in", "@aims.ac.in" accounts, Dundigal/Hyderabad/Telangana strings, and old lat/lng values. `__pycache__` .pyc files under backend/ and scripts/ also embed "Arundhathi" strings. These are stale copies of pre-rename files and should be deleted or scrubbed in V0.2.

### G. PWA manifest

No `manifest.webmanifest` / `site.webmanifest` exists in `public/`. The only manifest is `public/images/real/manifest.json` (image credit metadata, see section A). App title metadata lives in `index.html` (see section A).

---

## 2026-12-13 — Group 1 H1 closeout prompt and result

**Prompt summary:** Revalidate the full H1 rules/model pipeline with the dated train/validation split; choose expected-cost actions with a hard Section 8 floor; optimize per-code text red flags without holdout tuning; include sex/pregnancy in department features; report emergency recall and over-triage by age, sex, and complaint style; refit on all training rows; regenerate and format-check the submission; estimate waits using predicted priority.

**Result:** Validation primary 0.568273 versus same-period baseline 0.456895; emergency recall 0.911628 (196/215); safety 0.428126; department accuracy 0.659565; red-flag micro-F1 0.631148. Strict L1–2 rate is 16.37% versus 3.89% true emergency rate; over-triage cost is 2,375.0. The 8,872-row submission format check passed. Wait median for true emergencies: 21.23 min FCFS versus 0.35 min using predicted priority. Fairness gaps over 0.05 are called out in `docs/H1_RESULTS.md`.

**Checks:** `npm run lint` PASS; `npm run build` PASS; `npm test` unavailable (no test script yet). Python time-split evaluator and prediction format check PASS.

---

## 2026-12-13 — G0 cleanup batch

**Prompt summary:** Remove dead/duplicate project files in dependency-checked batches; remove FastAPI backend; keep the Python H1 pipeline; reduce app routes and staff roles; remove obsolete packages while preserving build/lint.

**Result:** Removed the independent dead files/pages/modules/backend and unused package dependencies. Kept active Firebase/C5 dependencies pending the requested Supabase project URL, anon key, Appendix A schema setup, and disabled public signups. Current tracked footprint: 342 files at G0 start, 204 remaining after this batch (138 deleted). Submission preserved. Build and lint pass; test command not yet defined until G2.

**Dependencies reported:** `CoachMarkTour` and `HelpDrawer` were imported by StaffLayout, so those layout imports/UI hooks were removed first. Removed route imports before deleting specified pages. `appointmentService` had a type-only dependency from calendarUtils; calendarUtils was unreferenced and removed before appointmentService. Charts, mockData, hospitalInfo, and C5 seed/context files remain where active imports exist.

---

## 2026-12-13 — Group 2 and Supabase foundation progress

**Prompt summary:** Continue the approved implementation without pausing for `continue`; keep the Section 8 Python rules and `src/engine` rule source unchanged.

**Result:** Added Vitest and converted the applicable Node-style tests. Updated stale tests to match the current interfaces without editing `src/engine` rule sources. Added isolated, explicitly synthetic DEMO service fixtures. Added `src/triage/section8.ts` as a mirror of the Python vital thresholds, tests for every Section 8 trigger, 0 BP and 96°F handling, floor/abstention tests, and `FULL_CODE/h1_triage/export_rules_parity.py` with the 500-row parity fixture/test. Prepared `src/lib/supabase.ts`, `FULL_CODE/supabase/schema.sql`, setup instructions, Supabase Auth and role guards. Full test run: 12 files / 128 tests PASS. `npm run lint` PASS. `npm run build` and the dist security scan PASS.

**Pending:** G0's active Firebase/C5 data migration and live Supabase verification depend on the owner-provided Project URL and anon key. No service-role key requested. See `docs/SUPABASE_SETUP.md`.

## 2026-12-13 — Supabase and G5 implementation progress

**Prompt summary:** Continue G0–G10 without waiting for `continue`; preserve `src/engine` rules and Python Section 8 rules; Supabase replaces Firebase; public contact is form-only, no patient phone, and no offline/PWA work.

**Result:** Contact writes through the Supabase client. The active triage form now uses the deduplicated 416-entry conditions catalog and language chips; catalog hints only raise the displayed priority. The routed Rules page now shows 25 Section 8 thresholds with deterministic self-tests; the retired R01–R13 page is removed while the engine source stays untouched. Added the Admin Metrics page and the global Quick Triage modal (Ctrl+Q/Alt+Q, timer, keyboard sex shortcuts, optional vitals, result, and queue acceptance). Removed the unrouted duplicate TriageAssistantPage.

**Checks:** `npm run lint` PASS; `npm test` PASS (13 files / 129 tests); `npm run build` and bundle scan PASS. Build output was removed after verification.

**Blocked external configuration:** The owner is configuring the existing Supabase project and will provide the Project URL and anon key. Until then, active C5/Firestore migration and live Auth/RLS/Realtime verification remain pending. Do not request or place a service-role key in the browser.

## 2026-12-13 — Additional implementation pass

**Prompt summary:** Continue the approved G0–G10 work without waiting for a continuation word. Preserve `src/engine` and Python Section 8 rules, use Supabase, keep the contact page form-only, and keep patient phone data out of the project.

**Result:** Confirmed the local env file has no Supabase or server secret values. Checked and removed unrouted Overview, legacy Rules, Queue and Bed Board pages plus their unused dependencies; removed the intro component and disconnected auth helper/demo-password type; replaced the unsupported Settings surface; adjusted staff/public palette styling; added the session-checked symptom-tag Vercel function and `vercel.json`; added admin wait caps limited to 60 minutes, read by the realtime queue; added Ctrl+K search for patients/beds/queue/conditions with recent terms; added the local service-role-only DEMO seed script; corrected bed audit actor claims to use `app_metadata`. The `apiClient.ts` helper was retained after discovery that three legacy service modules still import it. No change was made to `src/engine` or Python Section 8 source rules.

**Checks:** `npm run lint` PASS; `npm test` PASS (14 test files, 132 tests); `npm run build` and dist scan PASS. Removed `dist/` after build. `git diff --check` PASS. Cloud verification remains pending because the required URL/anon key have not arrived yet.

## 2026-12-13 — Continue all remaining groups

**Prompt:** The owner asked to proceed through G0 to the end without pausing for a “continue” message. Preserve the existing rulings: Supabase replaces Firebase, no patient phone, no offline queue/PWA, deep green branding, and do not edit `src/engine` or Python Section 8 rules.

**Result so far:** Continued the web move and package paths, removed remaining PWA artifacts, corrected patient-detail route role mapping, added route access tests, and re-ran lint/tests/build/secret scan successfully (15 files, 134 tests). Supabase remains owner-configured and live validation remains pending. See `HANDOFF.md` for current blockers and evidence.

## 2026-12-13 — Package and image cleanup

**Prompt:** Continue remaining local work autonomously, preserve the clinical rubric and safety rulings, and keep generated/data artifacts out of the package.

**Result:** Moved the evaluator into `FULL_CODE/h1_triage/`, moved the sample CSV to `submission/`, tightened ignore rules, removed unused image/PWA artifacts and an unreferenced model-monitor page, and restyled remaining non-triage teal/cyan/sky accents. `npm run lint`, `npm test` (15 files / 134 tests), `npm run build`, and the build secret scan pass. The latest full state and external blockers are in `HANDOFF.md`.

## 2026-12-13 — UI readability audit

**Prompt:** Apply the supplied UI requirements, especially minimum 12px text and the deep-green/neutral palette, while preserving triage and bed-map status colors only in their intended contexts.

**Result:** Updated all sub-12px text classes and SVG labels to 12px, removed residual non-triage cyan/teal/sky/indigo accents, and removed unreferenced image assets and model-monitor page. Source scan and web build/test checks pass. Live screen/contrast/Lighthouse checks remain pending Supabase setup and browser verification.

## 2026-12-13 — Header connectivity and role-menu cleanup

**Prompt:** Finish local G8 polish for connection status, role-switch removal, logout, deep-green palette, and minimum type size.

**Result:** Added dynamic connectivity status, removed role switching from the profile menu, added Logout, replaced remaining navy/teal chart/footer colors, and raised sub-12px text to 12px. All 134 web tests and build checks pass; Lighthouse and live responsive checks remain pending.

## 2026-12-13 — Search result coverage

**Prompt:** Complete the header search path/page search behavior while preserving role restrictions.

**Result:** Added accessible staff page results filtered through Nurse/Admin route permissions; patients, beds, queue tokens and condition catalog results remain. Local lint, 134 tests, build scan and diff checks pass. Live data search requires Supabase configuration.

## 2026-12-14 — F1 status audit

**Prompt:** Audit ignored/staged paths without opening `.env.local`, run lint/tests/build, and report G0–G9 status honestly.

**Result:** `.env.local` and local data are ignored; no paths staged. `git ls-files -ci` found five previously tracked paths that now match ignores, including a deleted model bundle. `.git` is read-only here, so no commit was attempted. Lint/build/scan pass; 15 Vitest files / 134 tests pass. G0/G3–G9 remain partial; G1/G2 deliverables are present and checked. See `HANDOFF.md` and the F1 chat status table.

## 2026-12-14 — F2 Supabase migration

**Prompt:** Remove Firebase and the C5/Firestore layer, migrate active writes/read paths and ambulances to Supabase, prepare safe staff seeding and live RLS checks, and scan the production bundle for secrets.

**Result:** Removed Firebase/C5 sources and dependency, FastAPI client services, and in-memory ambulance state after importer checks. Added Supabase visit submission/audit, route-role auth already in place, local-only staff seed and anon-key live checks. Build, lint and 12 Vitest files / 117 tests pass. The live check did not complete; owner must apply the SQL delta and run the staff seeding command. No secrets were printed.

## 2026-12-14 — F1 current-state audit and Supabase follow-up

**Prompt:** Check repository ignore/tracking status without opening `.env.local`, audit G0–G9 evidence, run lint/tests/build, and continue the Supabase live checks without displaying credentials.

**Result:** Confirmed `.env.local`, local data/model paths, dependencies and build output are ignored; no staged files or tracked local data/model files were found. `npm run lint`, `npm test` (12 files / 117 tests), `npm run build`, and the dist secret scan pass. Updated the live bed-race test to restore its temporary bed before calling `hold_bed`, and changed staff seeding to update the existing role account when its ID changes. Owner-reported staff seeding passed; latest live checks passed 5 of 8, with audit-row-dependent checks still unverified. No credentials were read or recorded.

