# Project handoff

Updated: 2026-12-14

## F1 — Current audit and checks (2026-12-14)

**Repository:** `.env.local`, `data/`, `models/`, `*.pkl`, `node_modules/`, and `dist/` are ignored. No staged paths or tracked local data/model artifacts were found. The worktree contains changes to `scripts/live_checks.ts` and `scripts/seed_staff.ts`; `.git` is read-only in the agent workspace, so the F1 commit remains an owner action.

**Checks:** `npm run lint` PASS; `npm test` PASS (12 files / 116 applicable tests after deleting the unused C5-only module/test); `npm run build` and dist secret scan PASS. Build emits the existing Vite `__dirname` and large-chunk warnings. Owner confirmed staff seeding PASS. Owner's latest live Supabase run reports all 8 security checks PASS, including verified Nurse visit writes using the Appendix A `complaint` column. Owner reports that the deployed website is working; direct browser verification is still unperformed here.

**G0–G9 status:** G0 PARTIAL (generated score/validation/build scratch has been removed, but the development workspace still has local data, environment and extracted folders); G1 DONE for current H1 deliverables (official validation primary 0.570597, recall 0.911628, Level 1–2 11.24% vs 3.89%, reports and 8,872-row format-checked submission); G2 DONE for local tests (12 files / 116 tests pass, including Section 8, parity, auth endpoint and queue ordering); G3 PARTIAL (owner reported all 8 live RLS checks pass; hosted login and role-route behavior remain unverified here); G4 PARTIAL (Vercel config and user-reported deployment exist, fresh-clone packaging is pending); G5 PARTIAL (triage, rules, metrics, replay and quick-triage code present; live browser behavior unverified); G6 PARTIAL (queue/bed code and bed-hold race check present; two-window/fairness UI checks unverified); G7 PARTIAL (driver/pre-arrival code and scoped live RPC checks present; phone/two-window checks unverified); G8 PARTIAL (design docs and palette fixes are present; viewport, contrast and Lighthouse checks unverified); G9 PARTIAL (required docs and an unrun packaging script exist; fresh-clone verification is pending and final ZIP has not been created).

**Next:** Continue the remaining F3–F9 implementation. Keep WARP connected for live Supabase checks. Never copy secrets into chat or documents; the final packaging script remains unrun.

## F3 — Triage UI progress (2026-12-14)

**Progress:** The routed triage page now independently applies the primer Section 8 vital floor to its result, appends fired Section 8 rule IDs, forces Level 1–2 routing to Emergency/Casualty, and uses the specified abstention message for uninformative complaints with at most one usable vital. Legacy R01–R13 identifiers are filtered from visible reasons. `src/engine` and Python rule files were not edited.

**Checks:** `npm run lint`, `npm test` (12 files / 117 tests), `npm run build`, and the dist scan PASS.

**Remaining:** The page still uses the old engine's text/tag and department suggestions. Replace those with the primer RF-code and department pipeline before marking F3 complete. Browser testing of the triage workflow is not performed.

**Quick Triage follow-up:** The keyboard dialog now permits an empty name, keeps optional vitals collapsed until the `V` key/button opens them, and applies the Section 8 floor and abstention rule before presenting/saving its result. The installed UI guidance was checked; the existing user-mandated deep-green tokens were preserved. Lint, 12 test files / 116 tests, build and secret scan pass. The dialog still needs real keyboard/browser timing verification.

## F2 — Supabase migration progress

**Done:** Removed the unused legacy data provider/client, database adapter, app config and SDK dependency. Replaced the routed ambulance page's in-memory store with Supabase reads, Realtime refreshes and database updates. Removed orphaned ambulance map/store files and legacy FastAPI client services after checking importers. Removed the unreferenced C5 domain model and its standalone test after confirming there were no production importers. Triage visit creation writes to `visits` and writes password-free audit events. Added local-only staff seeding, live RLS checks, and expanded the production bundle scan. Added the SQL policy delta needed for the revised checks. The pre-arrival UI/schema contain no patient phone, email or Aadhaar fields.

**Checks:** `npm run lint` PASS; `npm test` PASS (12 files / 117 tests at the time of migration); `npm run build` and bundle scan PASS. The active source, package manifest, Vite config and non-exempt docs have no old-provider references. Build retains a large JavaScript chunk warning. An earlier owner-reported live Supabase run had 5 PASS and 3 UNVERIFIED; today's live check did not pass authentication and all eight checks are UNVERIFIED. Staff seeding passed earlier. No credentials or error payloads were printed.

**Owner action needed:** None for the live database checks; owner reports all eight pass. Do not use the API host root as a website. The Supabase project URL is for API calls, while the Dashboard is the management UI. The owner reports the deployed website works.

## F7/F9 local progress

The Gemini symptom-tag endpoint now sends its server-only key in a request header instead of the URL and has mocked tests for missing sessions, non-staff roles, and strict allowed-tag filtering. The tests do not make external requests. The staff disclaimer and public waiting display use neutral dark gray instead of navy tones. The Admin Metrics page now shows the full validation cost breakdown and five largest level confusions. The fresh-clone packaging script is at `scripts/package_submission.ps1`; it excludes environment files, dependency/build/data directories, model artifacts, scratch score JSON, and non-submission CSVs, and preserves `submission/H1_predictions.csv`. The script has not been run and no zip has been created.

**Latest checks:** `npm run lint` PASS, `npm test` PASS (12 files / 116 tests), `npm run build` PASS including the dist secret scan. `vercel.json` parses as JSON. No phone/email/Aadhaar labels were found in `PreArrivalPage.tsx` or `ArrivingPanel.tsx`. Generated `dist/` was removed after build verification.

## Next

Continue F3 triage and remaining F4–F9 local work; do not create the final zip until the owner explicitly authorizes it and supplies the team ID. Hosted/browser/phone checks remain UNVERIFIED where they require owner access.

## Known limits

- Live login, RLS, row cleanup, Realtime between browser windows, phone driver flow, Vercel deployment, and Lighthouse are not verified.
- Python 3.13.17 and a repo-local ignored `.venv` are now installed. The official evaluator was rerun against `valid_predictions.csv` / `valid_truth.csv`; the saved submission format audit passed. Full fresh-clone Python verification remains pending.
- The triage page still uses the legacy TypeScript engine pending F3 replacement; the Python and Section 8 rule sources remain untouched.
- This is a synthetic-data prototype for clinician decision support, not production clinical software.

## 2026-12-14 — F8 official H1 recheck and wait estimate

**Superseded by the final corrected-floor rerun below:** the numbers in the older entries in this file are historical and are not the current H1 result.

**Prompt:** Continue the H1/web work, run the official validation scorer, and verify the 8,872-row submission without opening any environment file.

**Result:** Installed Python 3.13.17 and NumPy, pandas, scikit-learn and LightGBM in the ignored root `.venv`. `evaluate.py` rerun on the untouched validation artifacts reports primary 0.568273, emergency recall 0.911628 (196/215), safety 0.428126, department accuracy 0.659565, red-flag micro-F1 0.631148, team cost 4678.5, 19 missed emergencies, over-triage cost 2375.0, and 952 abstentions. Submission format check passed for 8,872 unique IDs, allowed levels/departments/RF codes, confidence 0–1, and blank department for ABSTAIN. Added the oracle true-label wait scenario, explicitly marked as an upper-bound performance estimate: 21.23 minutes FCFS, 0.35 minutes predicted-priority, 0.27 minutes oracle true-label priority. Updated `H1_RESULTS.md` and `wait_results.json`. The 16.4% strict Level 1–2 rate versus 3.9% true emergency rate remains a major over-triage limitation; no validation-driven tuning was performed.

**Checks:** `npm run lint` PASS; `npm test` PASS (12 files / 116 tests); `npm run build` and bundle scan PASS; generated `dist/` removed. The evaluator command exited 0. Git metadata is read-only in this workspace, so no commit was made. Browser, live hosted login, phone, Realtime, Lighthouse, and fresh-clone checks remain UNVERIFIED.

**Live Supabase retry:** `npm run live:checks` from this workspace stopped during Nurse authentication, so all eight results are UNVERIFIED for this run. This does not replace the owner's earlier report of all eight live checks passing; the current workspace credentials/account state could not reproduce it. No credential values were read or shown.

## 2026-12-14 — F8 final retrain and submission regeneration

**Result:** Fixed two stale paths in `honest_eval.py` after the first attempt stopped before final training: the scorer now resolves beside the H1 package, and score/format helpers import from `FULL_CODE.h1_triage.official_evaluate`. The successful rerun kept the 2026-08-23..29 holdout out of model/threshold fitting, scored it with the official evaluator (primary 0.568273, emergency recall 0.911628, safety 0.428126, department 0.659565, RF-F1 0.631148), then retrained on all 21,455 training visits and regenerated `submission/H1_predictions.csv`. The script printed `FORMAT CHECK: PASS` for 8,872 rows. Updated the report and validation JSON, and reran predicted-priority plus oracle upper-bound wait estimates. Final zip remains intentionally uncreated.

**Packaging dependency follow-up:** Import search found the root baseline module was required by `honest_eval.py` and `utils/red_flag_text.py`. Moved it to `FULL_CODE/h1_triage/baseline.py`, updated those imports and command examples, then removed the now-unused root `baseline/` folder. Updated root and H1 READMEs so validation uses the held-out predictions/truth from `honest_eval`; they no longer compare test IDs against training labels. Removed only verified generated root score/prediction scratch files after reports were saved.

## 2026-12-14 — Final corrected-floor H1 run

**Prompt:** Finish the final H1 run, score its held-out predictions with the official evaluator, refresh the predicted-priority wait report, and run web lint, tests and build without creating a ZIP.

**Result:** The final Section 8 floor behavior preserves ABSTAIN for immediate nurse review and applies a non-abstain floor through Level 3. Official validation score: primary 0.570597; emergency recall 0.911628 (196/215; 19 misses); safety 0.428371; department accuracy 0.681345; red-flag micro-F1 0.631148. Cost: missed 380.0, under-triage 566.0, over-triage 2115.0, abstain 1615.5; 1,236 abstentions. Strict Level 1–2 share 11.24% versus 3.89% true emergency rate. Wait medians: 21.23 minutes FCFS; 0.33 predicted-priority; 0.27 true-label oracle upper bound. Retraining regenerated the 8,872-row submission and its format check passed. Lint passed, Vitest passed (12 files / 116 tests), and production build plus dist secret scan passed; build warned that the main JS chunk exceeds 500 KB. Current result details are in `H1_RESULTS.md` and `reports/validation.json`. External browser, two-window, phone, hosted deployment, Lighthouse and owner-run live Supabase behavior remain unverified here. The final ZIP remains uncreated.

Updated the root README H1 table and summary to these final metrics, the 11.24% Level 1–2 rate, over-triage cost, and predicted-priority wait estimate. Removed generated `dist/`, validation CSVs and score JSON after their results were saved; all were confirmed ignored or disposable outputs, with reports and the tracked submission preserved.

## 2026-12-14 — Intake, hospital identity, and arrival-log UI

**Prompt:** Apply the owner’s demo feedback to the public landing, About, staff login/header, triage and Quick Triage forms, arrivals/ambulance panel, bed map, shortcuts, and arrival logs.

**Result:** Renamed visible branding to Chandrapuri District Hospital; removed the landing “How it works” block and hero Staff login CTA, made the emergency CTA red, and improved About text contrast. The staff shell now uses a CH mark, removes the top disclaimer, Online chip, language label and Quick Triage button while preserving Ctrl+Q/Alt+Q, and hides the Safety/Rules menu group. Added a Logs route; visit intake now creates visible `OPD-…` codes, records the current time automatically, accepts completed age years/months under two, pregnancy, arrival mode, and optional complaint/history/vitals. Quick Triage accepts the same core history fields and displays department and red flags. Added a compact Arriving list and ambulance mini-map with estimated ETA labels, a Ctrl+T/Alt+T trip shortcut, and a fixed-column 2D bed layout. Visit metadata is kept in the existing JSON `reasons` field to avoid a Supabase schema change; the database UUID remains the internal primary key. The Logs page has live Supabase visits plus a separate historical DEMO tab populated from the synthetic `data/arrival_log.csv` export (30,327 rows, no patient names). The historical columns include visit ID, date, token, arrival timestamp, consultation minutes, and FCFS consult-start timestamp. Live consultation metadata is captured as visits enter and leave “With doctor.” Lint and production build/secret scan pass. Browser appearance, live map behavior, and Supabase persistence remain unverified here. The generated `dist/` folder is removed after build verification.

**Final verification after the arrival-log correction:** `npm run lint` PASS; `npm test` PASS (12 files / 116 tests); `npm run build` PASS, including the dist secret scan. Vite emitted only the existing native-config and large-chunk warnings. Generated `dist/` was removed. Browser layout, live inference against the trained Python model, Supabase writes/realtime, phone trip flow, and Lighthouse remain unverified.

## 2026-12-14 — Landing page adaptation from supplied HTML

Adapted the user-provided static landing mockup into the existing React app. The hero now uses its hospital/ambulance illustration and message treatment, while keeping the established Chandrapuri District Hospital name, red emergency CTA, and 108/112 guidance. Converted the emergency CTA and footer destinations to React Router links for `/arriving`, `/about`, `/faqs`, `/contact`, `/terms`, `/privacy`, `/disclaimer`, `/display`, and `/staff/login`; the existing public header links already use those app routes. Replaced the mockup’s one-off theme script with the app’s persistent ThemeContext toggle. Kept the previously requested landing-page scope without reintroducing the “How it works” section. `npm run lint` and `npm run build` with the dist secret scan passed; generated `dist/` is removed after verification. Browser appearance and navigation remain unverified in a real browser.
