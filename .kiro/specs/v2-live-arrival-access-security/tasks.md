# Implementation Plan: v2-live-arrival-access-security

## Overview

Thirteen task groups (V0–V12) delivered one at a time on branch `v2-live-arrival-access-security`.
After each group: run `npm test` and `npm run build`, report every checklist item PASS/FAIL with
one line of evidence, fix failures, commit, then stop and wait for "continue".

Stack: **React 19 + TypeScript + Vite + Tailwind CSS v4 + Firebase (Auth + Firestore)**,
FastAPI backend untouched. The triage engine in `src/engine` (rules R01–R13, escalate-only,
abstention) must never be modified.

This file currently contains **Group V0 (group 1 of 13)**. Groups V1–V12 will be appended in
later runs.

---

## Group V0 — Rebrand to Government Hospital TriageIQ and scrub details

_Requirements: 1.1–1.4, 2.1–2.6, 3.1–3.7, 4.1–4.2, 5.1–5.6_

- [x] **V0.1 Search first.** Run and record the whole-repo identity scan
  - Add `scripts/identity-scan.ps1`: case-insensitive scan over tracked files for
    `Arundhathi | Dundigal | Hyderabad | Telangana | Institute of Medical Sciences | MLRIT |
    500043 | @gmail | @example | +91 | 80556 | <any 10-digit phone-shaped string>` — exclude
    `108` and `112` from the phone check
  - Coverage: `src/**`, `backend/**`, `public/**`, root `*.md`, `*.json`, `index.html`,
    `firestore.rules`, seed data
  - Print the hit list (file + line) and append it to `docs/PROMPTS.md` (create `docs/`)
  - **Change nothing in this task** — V0.1 is read-only reconnaissance
  - _Requirements: 2.1_
- [x] **V0.2 Replace brand strings.** Rename the product everywhere
  - Add `BRAND` (productName "Government Hospital TriageIQ", shortName "TriageIQ", hospitalName
    "Government Hospital", emergencyNumbers `['108','112']`) to `src/config/hospital.ts`
  - Replace every "Government Hospital Institute of Medical Sciences & Hospital" and institution
    name with `BRAND` imports in: `index.html` (title, description, OG/Twitter meta),
    `Intro.tsx`, `Header.tsx`, `Sidebar.tsx`, `ClinicalFooter.tsx`, `LandingPage.tsx`,
    `AboutPage.tsx`, `README.md`, `HANDOFF.md`, i18n files
  - `package.json` name → `government-hospital-triageiq`
  - Update every `document.title = …` setter to use the TriageIQ name
  - _Requirements: 1.1, 1.2, 1.3_
- [x] **V0.3 Remove contact details from config and data**
  - `src/config/hospital.ts`: delete `campus`, `location`, `website`, the location quick fact,
    and `imagePath`/`fallbackGradient` service-photo fields (rebuild services grid as flat
    icon + text, no photos); keep name, departments, settings, `BRAND`
  - `src/data/hospitalInfo.ts`: slim `HospitalOfficialProfile` to `{ name, shortName,
    departments, settings }`; delete `address`, `contacts`, `workingHours`, `accreditation`,
    `officialWebsite`, `media.campusPhoto`/`emergencyPhoto`; keep the bundled emblem import
  - Run `npm run lint` after the config edits — every missed consumer of a deleted field must
    fail tsc and be fixed in the same pass
  - _Requirements: 2.2, 2.3_
- [x] **V0.4 Rewrite ContactPage as a form-only, Firestore-backed message page**
  - `src/pages/ContactPage.tsx`: form with name (1–120 chars), topic (fixed enum: General
    enquiry / Grievance / Feedback / Technical issue), message (10–2000 chars), consent
    checkbox; delete address, phone, email, hours, and the OpenStreetMap iframe
  - Extract `validateContactForm(input)` as a pure function (unit-testable)
  - `src/services/firestoreService.ts`: add `ContactMessageDoc` + `submitContactMessage()`
    (clamped fields, `consentGiven: true`, ISO `submittedAt`, `serverTimestamp()`), errors
    funnel through `handleFirestoreError(…, OperationType.CREATE, 'contactMessages')`
  - Page states: pending on submit, success confirmation, recoverable error banner with retry
    that preserves user input
  - `firestore.rules`: add the `contactMessages` public-create rule from the design
    (hasOnly field set, size limits, `consentGiven == true`, read/update/delete denied); add
    emulator tests to `firestore.rules.test.ts`
  - _Requirements: 3.1–3.5_
- [x] **V0.5 Public pages: footer, departments, doctors, legal**
  - Footers (`ClinicalFooter.tsx` + portal footers): legal links only plus the line
    "Emergency: 108 or 112" (from `BRAND.emergencyNumbers`)
  - `DepartmentsPage.tsx` / `DepartmentDetailPage.tsx` / `DoctorsPage.tsx`: DEMO-labelled
    entries, no personal contact details; doctor entries show name, specialty, distance ("X km
    away", no place name) only
  - Legal pages (`GrievancePage.tsx`, `PrivacyPage.tsx`, `TermsPage.tsx`, etc.): replace phone/
    email contact blocks with "Use the contact form" linking to `/contact`
  - `faqData.ts`: remove any address/phone/email answers
  - `EmergencyPage.tsx` / `AppointmentsPage.tsx`: remove hospital map renders and pins;
    keep internal coordinates for distance sorting (V0.6)
  - _Requirements: 3.6, 3.7, 4.1, 4.2, 2.4, 2.5_
- [x] **V0.6 (covered in V0.5 execution) Distance sorting without display**
  - Doctor/appointment distance sorting continues to use internal lat/lng from existing data;
    verify no rendered string shows a hospital address or place name
  - _Requirements: 2.5_
- [x] **V0.7 Create the design system and tokens**
  - `docs/DESIGN_SYSTEM.md`: one blue `#0B5FA5` for actions/focus; neutral greys; triage
    colours L1 `#D32F2F`, L2 `#F57C00`, L3 `#FBC02D`, L4 `#388E3C`, L5 `#1976D2` (triage
    badges only); bed colours free `#2E7D32`, occupied `#C62828`, held `#8A94A0` each with a
    text/icon label; flat design, 1px borders, 6–8px radius, no gradients, no glass, no emoji,
    no stock photos, no marketing phrases; Inter, 16px base, 44px touch targets, contrast
    ≥ 4.5:1; light + dark, keyboard nav, mobile ≥ 320px, `prefers-reduced-motion`; note that
    conflicting design-skill suggestions are ignored
  - `src/index.css`: Tailwind v4 `@theme` tokens (`--color-action`, `--color-triage-l1…l5`,
    `--color-bed-*`, `--radius-card: 8px`, `--radius-control: 6px`, `--font-sans: Inter…`)
  - Migrate footer, contact form, and legal pages to the tokens; other files migrate as later
    groups touch them
  - `index.html`: drop Plus Jakarta Sans from the fonts link (keep Inter + Noto Sans Telugu)
  - _Requirements: 5.1–5.6_
- [x] **V0.8 Verify clean and ship the group**
  - `public/manifest.webmanifest` (if not created during V0.2/V0.7): minimal manifest —
    name "Government Hospital TriageIQ", short_name "TriageIQ", standalone, theme
    `#0B5FA5`, icons from existing public assets; link it in `index.html`
  - Re-run `scripts/identity-scan.ps1` and record zero matches in `docs/PROMPTS.md`
  - Run `npm test`, `npm run lint`, `npm run build`; confirm `git diff --stat src/engine` is
    empty
  - Report V0-C1…V0-C5 PASS/FAIL with one line of evidence each; fix failures; commit
    (`feat: rebrand to Government Hospital TriageIQ and scrub hospital identity`); update
    `docs/HANDOFF.md`
  - _Requirements: 1.4, 2.1, 2.6, gate_

### V0 acceptance checklist

- [x] V0-C1 — Repo search for the listed names, addresses, phone numbers and emails returns
  zero matches
- [x] V0-C2 — Contact page has a form only, no address, phone, email or map
- [x] V0-C3 — Page titles, meta tags and the PWA manifest say "Government Hospital TriageIQ"
- [x] V0-C4 — Only 108 and 112 appear as phone numbers anywhere
- [x] V0-C5 — `docs/DESIGN_SYSTEM.md` exists and follows Section 2

---

<!-- Groups V1–V12 (2 of 13 … 13 of 13) will be appended in future runs. -->
