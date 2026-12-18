# Evaluation readiness guide

## Pages currently connected to routes

Public pages:

| URL | Purpose |
|---|---|
| `/` | Public home and links to arrival information. |
| `/about` | Hospital and product overview. |
| `/faqs` | Answers common visitor questions. |
| `/contact` | Contact form. |
| `/terms`, `/privacy`, `/disclaimer` | Legal and use limitations. |
| `/arriving` | Public pre-arrival form. |
| `/arriving/status/:code` | Public status for a case code. |
| `/staff/login` | Staff sign-in. |
| `/driver/:token` | Location sharing for an ambulance driver link. |
| `/403`, `/offline` | Access-denied and local-service-unavailable pages. |

Staff pages (protected by staff sign-in):

| URL | Purpose |
|---|---|
| `/staff` | Redirects to triage. |
| `/staff/triage` | Enter intake, get advisory triage and add a visit. |
| `/staff/queues` | Move visits through waiting, called, doctor, bed and exit stages; track today's doctor capacity. |
| `/staff/patients` | Find registered visits. |
| `/staff/patients/:id` | View one visit's details. |
| `/staff/bed-board` | View beds, hold a free bed and confirm/cancel a hold. |
| `/staff/bed-setup` | Configure wards and beds. |
| `/staff/ambulances` | Create and follow local ambulance trips. |
| `/staff/transfers` | Record and track inter-hospital transfer requests. |
| `/staff/logs` | Review arrival and exit/consultation logs. |
| `/staff/rules` | Read the Section 8 rule reference. |
| `/staff/metrics` | View available model metrics and limits. |
| `/staff/analytics` | View operational summaries. |
| `/staff/audit-log` | Review staff actions. |
| `/staff/settings` | Configure bed and queue wait settings. |

The exact route table is in `FULL_CODE/web/src/App.tsx`; sidebar links are in `FULL_CODE/web/src/layouts/StaffLayout.tsx`.

## Unrouted code: review before deleting

These components have no production route/import in `App.tsx` at this checkout. They are deletion candidates, not confirmed safe-to-delete files:

| Candidate | What it appears to be | Dependency note |
|---|---|---|
| `FULL_CODE/web/src/components/views/AlertsPage.tsx` | Old alerts screen. | No import found in `src/`; check whether a test or external demo relies on it before removal. |
| `FULL_CODE/web/src/components/views/WaitingDisplayPage.tsx` | Waiting-room display/kiosk screen. | No import found in `src/`. |
| `TrackPage` export in `FULL_CODE/web/src/pages/StaticPages.tsx` | Older tracking page. | File is still used for other static page exports; remove only the export and its dependencies if approved. |
| `FULL_CODE/web/src/components/common/QueueEscalationTimer.tsx` | Older queue timer widget. | No import found in `src/`. |
| `FULL_CODE/web/src/components/common/CriticalAlertBanner.tsx` | Older alert banner. | No import found in `src/`. |
| `FULL_CODE/web/src/components/common/LanguageToggle.tsx` | Standalone language picker. | No import found in `src/`. |
| `FULL_CODE/web/src/components/views/H1ReplayPanel.tsx` | H1 replay panel. | Only its own test imports it; the production app does not. Keep if replay is part of the judging demo. |
| `FULL_CODE/web/src/pages/legal/TermsPage.tsx` | Duplicate Terms screen. | `App.tsx` uses `TermsPage` exported by `StaticPages.tsx` instead. |
| `FULL_CODE/web/src/pages/legal/DisclaimerPage.tsx` | Duplicate Disclaimer screen. | `App.tsx` uses `DisclaimerPage` exported by `StaticPages.tsx` instead. |

The earlier “Skills” label is not a routed page in the current `App.tsx`. Do not delete the skills/agent configuration folders based only on their name; they are not website pages and may contain project instructions.

## Challenge submission checklist

1. Preserve the exact organizer split: labelled training is 2026-08-03–2026-08-29; hidden test is 2026-08-30–2026-09-09. Never tune with hidden test labels.
2. Keep the organizer’s required output at `submission/H1_predictions.csv`, with the exact five columns, all 8,872 test visit IDs once each, valid levels/departments/RF codes, and valid confidence values. ABSTAIN requires an empty department.
3. Keep the solution code in `FULL_CODE/` and the team-authored reviewer README at the repository root. The organizer requires all three parts in the team zip: README, submission CSV, and FULL_CODE code. The root `.gitignore` belongs in the package too.
4. Run the official format loader against the committed submission. Use the official evaluator only with the approved labelled split; the hidden test labels are not available to teams.
5. Reconcile the competing historical validation reports before quoting one score. See `FULL_CODE/h1_triage/MODEL_PROVENANCE.md`; do not select or tune a model using test results.
6. Inspect `git status` and the final staged file list. Keep data files, local databases, virtual environments, caches, passwords and generated scratch predictions out of the zip. Keep the required submission CSV tracked.
7. The package script is `FULL_CODE/web/scripts/package_submission.ps1`. It was not run as part of this checklist. Confirm the team ID and package contents before creating the final zip.
8. Demo the local app with synthetic records only. Show a triage case, queue movement, a bed hold and the clinician-decision disclaimer. Clearly state that local SQLite data stays on that computer and live traffic routing is not configured.

## Nurse doctor-capacity workflow

On the Queue page, a nurse sets the number of doctors on duty for the current day. The count is saved in local SQLite and recorded in the audit log. Moving a patient into “At doctor” atomically claims one free doctor slot. If no slot is free, the API rejects the move; moving that patient out of consultation releases the slot. The count input is locked while any patient is in consultation, and the API enforces the same restriction so another browser tab cannot bypass it. The daily count is stored with the local date and starts at zero on a new day.

Before presenting this workflow, run the app locally and confirm that the API starts, the queue loads, setting a count works, the first patient occupies a slot, a second patient is blocked when all slots are occupied, finishing the consultation frees the slot, and count editing is blocked during an active consultation. This browser/API flow remains UNVERIFIED until run on the target computer.

## Tomorrow morning: quick sequence

1. Open a fresh PowerShell at the project root and run `git status --short`.
2. Run the web lint, test and build commands in `README.md`.
3. Confirm `submission/H1_predictions.csv` is tracked and run the format-loader command in `README.md`.
4. Open `README.md` and this guide; remove any score claim you cannot trace to an official reproducible report.
5. Start the local app and use synthetic data to rehearse the demo.
6. Confirm the registered team ID and zip only after reviewing the generated file list. Do not include `.env*`, `data/`, local SQLite files, `.venv`, `node_modules`, `dist`, or scratch reports.
7. Submit the team zip through the organizer’s required channel. This guide does not verify portal upload, a browser session, or the final zip.
