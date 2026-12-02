# Implementation Plan: Government Hospital TriageIQ Modules P11-P24

## Overview

Build feature modules P12, P14, P16, P17, P19, P20, P21, P22, P23, P24 for Government Hospital TriageIQ on top of the existing React 19 + TypeScript + Vite + Tailwind CSS v4 + Firebase stack.

## Task Dependency Graph

```json
{"waves":[{"id":1,"tasks":["1","11","16","21","27","31","33","37","41"]},{"id":2,"tasks":["2","12","17","22","28","32","34","38","42"]},{"id":3,"tasks":["3","13","18","23","29","35","39"]},{"id":4,"tasks":["4","14","19","24","30","36","40"]},{"id":5,"tasks":["5","15","20","25"]},{"id":6,"tasks":["6","26"]},{"id":7,"tasks":["7"]},{"id":8,"tasks":["8"]},{"id":9,"tasks":["9"]},{"id":10,"tasks":["10"]}]}
```

## Tasks

### P12 Appointments

- [x] 1. Create `src/services/appointmentService.ts` — haversineKm, generateSlots, bookAppointment with Firestore transaction (doc ID doctorId_date_slot), cancelAppointment, getPatientAppointments, seedDemoDoctors with 10 DEMO doctors across 5 departments near Dundigal
- [x] 2. Create `src/pages/AppointmentsPage.tsx` — 4-step wizard: department/doctor search, doctor list sorted by distance with Use-my-location, date picker and slot grid, confirm and success screen with .ics download and My Appointments tab
- [x] 3. Create `src/utils/calendarUtils.ts` — generateICS function for RFC 5545 calendar file download
- [x] 4. Add triage-level 4 and 5 banner in TriagePage results screen: "Your condition is not urgent. Would you like to book an appointment?" with link to /app/appointments
- [x] 5. Add route app/appointments in `src/App.tsx` and navigation link in patient portal

### P14 Care Plan Generator

- [x] 6. Create `src/modules/careplan/types.ts` — Medicine, FollowUp, DischargeSummary, VerificationResult, CarePlanDoc interfaces
- [x] 7. Create `src/modules/careplan/carePlanEngine.ts` — buildTemplatePlan (deterministic English from structured fields), verifyPlan (extract and compare medicines/doses/frequencies), readabilityGrade (Flesch-Kincaid approximation)
- [x] 8. Create `src/modules/careplan/CarePlanPage.tsx` — 3 tabs: Source form with repeatable medicine rows and chip inputs for warning signs/diet/activity/follow-ups; Plan view with language toggle EN/TE, verification banner, readability badge, 4 sections; Fridge Sheet with large fonts, print CSS, read-aloud button
- [x] 9. Add Noto Sans Telugu font import in `index.html` and `.telugu-text` class in CSS; apply to Telugu plan content
- [x] 10. Add route app/careplan in `src/App.tsx`

### P16 Medicine Safety

- [x] 11. Create `src/data/drugs.json` with 40 common Indian medicines: generic name, brands array, class, renalAdjustment boolean, eGFRThreshold number, pregnancyCategory string
- [x] 12. Create `src/data/interactions.json` with 14 interaction and duplicate-therapy pairs including severity major/moderate/minor, issue text, and specific prescriber action text
- [x] 13. Create `src/modules/medsafety/drugService.ts` — normalize (lowercase strip non-alphanum), jaroWinkler algorithm, resolveDrug (exact brand then exact generic then fuzzy), checkPatient (interactions, duplicate class, renal dose, pregnancy), alertBurden metric
- [x] 14. Create `src/modules/medsafety/MedSafetyPage.tsx` — patient info row, medicine textarea, resolved medicines table with confidence column, permanent disclaimer banner, alert list sorted major then moderate then minor with collapsible confidence section, low-severity toggle off by default, alert burden metric
- [x] 15. Add route app/medsafety in `src/App.tsx`

### P17 Medication Adherence

- [x] 16. Create `src/modules/adherence/types.ts` — MedicineSchedule, DoseEvent, DoseStatus types
- [x] 17. Create `src/modules/adherence/adherenceEngine.ts` — generateSchedule (time slots from medicine definition), classifyDose (on-time within 60 min, late 60-180 min), detectMissed (3 hours past due), adherencePct, computeInsights (best time of day, most missed, trend, tip)
- [x] 18. Create `src/modules/adherence/MedicinesPage.tsx` — Today tab with timeline grouped Morning/Afternoon/Evening/Night, Take and Skip buttons, pillbox simulator section; History tab with 4-week calendar heat-map and weekly adherence chart; Insights tab with best-time, most-missed, trend cards
- [x] 19. Add medicine modal (name, dose, times checkboxes, start/end date, with-food) saving to localStorage; add caregiver view showing linked patients with missed doses highlighted; add browser Notification API reminders with in-app banner fallback
- [x] 20. Add route app/medicines in `src/App.tsx`

### P19 Analytics and Simulation

- [x] 21. Create `src/modules/analytics/simulationEngine.ts` — simulateFCFS and simulateSmartTriage with Poisson arrivals, priority queue, age-boost for L4/L5 waiting over 90 min; write results object with medianWait and p90Wait per level for both policies
- [x] 22. Enhance `src/components/views/AnalyticsPage.tsx` — KPI strip, arrivals-by-hour line chart, triage-levels bar chart, before/after wait-time grouped bar chart, model monitor panel, num-doctors and arrival-rate sliders that update simulation chart, assumptions footnote

### P20 Admin Dashboard

- [x] 23. Enhance `src/components/views/AdminUsersPage.tsx` — searchable user table, create staff user modal with role dropdown, disable/enable toggle; every role change writes an audit entry to Firestore audit_log collection
- [x] 24. Enhance `src/components/views/AuditLogPage.tsx` — append-only audit table with actor/action/date filters, CSV export button, no edit or delete controls anywhere on the page
- [x] 25. Enhance `src/components/views/ModelMonitorPage.tsx` — assessment count, overrides split by direction more-urgent and less-urgent, abstention rate, drift warning banner when L1-L2 share changes by more than 5 percentage points week over week
- [x] 26. Add data retention settings section to SettingsPage or AdminUsersPage: placeholder retention policy display and a demo-patient delete button with confirmation

### P21 Public Hospital Pages

- [x] 27. Create `src/pages/AboutPage.tsx` — route /about — Mission section, How Smart Triage Works 3-step explanation for patients, Data Safety paragraph linking to /privacy, Timeline with 3 DEMO entries
- [x] 28. Create `src/pages/DepartmentsPage.tsx` and `src/pages/DepartmentDetailPage.tsx` — routes /departments and /departments/:id — 5 departments list, each detail page shows placeholder doctors with DEMO tag and a Book appointment button linking to /app/appointments
- [x] 29. Create `src/pages/DoctorsPage.tsx` — route /doctors — search bar, department/language/available-today filters, doctor cards using same DEMO doctor seed data, Book appointment button on each card
- [x] 30. Create `src/pages/ContactPage.tsx` — route /contact — OSM iframe map centred on Dundigal, placeholder address and phone marked to-be-confirmed, validated contact form with consent checkbox and success message, grievance redressal link

### P22 FAQs

- [x] 31. Create `src/data/faqData.ts` with 14 FAQs across 6 categories: Using the site, Triage and safety, Appointments, Privacy and data, Medicines and care plans, Emergencies
- [x] 32. Create `src/pages/FAQsPage.tsx` — route /faqs — live-search bar, category tabs, accessible accordion with keyboard navigation, emergency numbers 108 and 112 prominently displayed in Emergencies category, JSON-LD FAQPage schema script tag, Still need help card linking to /contact

### P23 Legal Pages

- [x] 33. Create `src/components/common/LegalLayout.tsx` — sticky table of contents extracted from h2 headings, version and last-updated date, Print button, prototype banner warning
- [x] 34. Create all 7 legal pages in `src/pages/legal/`: TermsPage /terms, PrivacyPage /privacy, DisclaimerPage /disclaimer, CookiePolicyPage /cookies, AccessibilityPage /accessibility, GrievancePage /grievance, PatientRightsPage /patient-rights; each uses LegalLayout with appropriate section content and placeholder markers
- [x] 35. Create `src/components/common/CookieBanner.tsx` — fixed bottom bar shown when no cookieChoice in localStorage, Accept Necessary Only button, Accept All button, Customise link to /cookies; persists choice to localStorage
- [x] 36. Update `src/layouts/PublicLayout.tsx` footer — add all 7 legal page links and add About, Departments, Doctors, FAQs, Contact links

### P24 System Pages

- [x] 37. Create `src/pages/system/NotFoundPage.tsx` — unique title Page not found, search box, quick links Home/Appointments/FAQs/Contact; create ForbiddenPage.tsx with role explanation; create OfflinePage.tsx listing what works offline; create MaintenancePage.tsx with emergency numbers
- [x] 38. Create `src/pages/SitemapPage.tsx` — route /sitemap — 3 sections: Public Pages, App (requires login), Legal and Policies, each entry a link with one-line description
- [x] 39. Create `src/components/common/SkipToContent.tsx` — visually hidden link that becomes visible on focus, targets id="main-content"; add it as first child in PublicLayout and StaffLayout
- [x] 40. Create `src/components/common/Skeleton.tsx` — Skeleton component with animate-pulse and PageSkeleton preset; add OG meta tags to index.html; change catch-all route in App.tsx from redirect to NotFoundPage

### Routes and Navigation

- [x] 41. Add all new routes to `src/App.tsx` under PublicLayout: about, departments, departments/:id, doctors, contact, faqs, cookies, accessibility, grievance, patient-rights, sitemap, 403, offline, maintenance; add under authenticated section: app/appointments, app/careplan, app/medsafety, app/medicines
- [x] 42. Add navigation links to PublicLayout header: About, Departments, Doctors, FAQs, Contact; add links to patient portal sidebar: Appointments, Medicines, Care Plan

## Notes

- Never modify `src/engine/` — clinical logic is off-limits
- All demo data must be clearly marked DEMO
- Clinical footer required on every clinical screen: "Decision support only. A clinician decides."
- Design: flat, one primary blue #0B5FA5, no gradients, no emoji, touch targets >= 44px, visible focus rings
- Run `npm run build` after completing each task group and fix TypeScript errors before continuing
