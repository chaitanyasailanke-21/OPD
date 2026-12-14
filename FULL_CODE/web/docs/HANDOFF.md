# Project handoff

Updated: 2026-12-14

## F1 — Current audit and checks (2026-12-14)

**Repository:** `.env.local`, `data/`, `models/`, `*.pkl`, `node_modules/`, and `dist/` are ignored. No staged paths or tracked local data/model artifacts were found. The worktree contains changes to `scripts/live_checks.ts` and `scripts/seed_staff.ts`; `.git` is read-only in the agent workspace, so the F1 commit remains an owner action.

**Checks:** `npm run lint` PASS; `npm test` PASS (12 files / 117 tests); `npm run build` and dist secret scan PASS. Build emits only the existing `__dirname` and large-chunk warnings. Staff seeding PASS was reported by the owner. Live Supabase checks: 5 PASS, 3 UNVERIFIED because no audit row existed. The competing-bed check now restores its test bed after the nurse-write probe; latest owner run passed the race and holder-only confirmation check. Browser staff login/audit creation is still unverified.

**G0–G9 status:** G0 PARTIAL (old root scratch/extracted files remain); G1 PARTIAL (honest validation artifacts exist, but the predicted Level 1–2 rate is 16.4% versus 3.9% true emergencies); G2 DONE (12 files / 117 tests); G3 PARTIAL (seed passed, three audit-dependent live checks and browser login unverified); G4 PARTIAL (Vercel config and user-reported deployment exist, packaging still has root extras); G5 PARTIAL (triage, rules, metrics, replay and quick-triage code present; live browser behavior unverified); G6 PARTIAL (queue/bed code and bed-hold race check present; two-window/fairness UI checks unverified); G7 PARTIAL (driver/pre-arrival code and scoped live RPC checks present; phone/two-window checks unverified); G8 PARTIAL (design docs and styling present; viewport, contrast and Lighthouse checks unverified); G9 PARTIAL (required docs exist, root cleanup and fresh-clone/zip verification remain).

**Next:** Finish F1 commit in the owner's checkout, then continue F2 and remaining groups. Keep WARP connected for live Supabase checks. Never copy secrets into chat or documents.

## F2 — Supabase migration progress

**Done:** Removed the unused C5/Firebase provider, client, Firestore adapter, Firebase app config and Firebase SDK dependency. Replaced the routed ambulance page's in-memory store with Supabase reads, Realtime refreshes and database updates. Removed orphaned ambulance map/store files and legacy FastAPI client services after checking importers. Triage visit creation writes to `visits` and writes password-free audit events. Added local-only staff seeding, live RLS checks, and expanded the production bundle scan. Added the SQL policy delta needed for the revised checks.

**Checks:** `npm run lint` PASS; `npm test` PASS (12 files / 117 tests); `npm run build` and bundle scan PASS. `rg -i firebase src package.json vite.config.ts docs` has no matches after this handoff rewrite. Build retains a large JavaScript chunk warning. The live Supabase check was attempted but could not authenticate/complete; no credentials or error payloads were printed.

**Owner action needed:** Apply `FULL_CODE/supabase/live_checks_delta.sql` in Supabase SQL Editor, then run `npm run seed:staff` from `FULL_CODE/web` yourself (the command needs the local service-role key). After both steps, re-run `npm run live:checks`. Never send the service-role key. Git cannot stage or commit in this workspace; see the F2 commands in the chat.

## Next

Continue F3 triage console work after the owner action above is available for live verification. Then continue F4–F10 in order. Do not create the final zip until explicitly requested after providing the team ID.

## Known limits

- Live login, RLS, row cleanup, Realtime between browser windows, phone driver flow, Vercel deployment, and Lighthouse are not verified.
- Python is unavailable in this workspace, so training/evaluation and fresh-clone Python commands have not been rerun.
- The triage page still uses the legacy TypeScript engine pending F3 replacement; the Python and Section 8 rule sources remain untouched.
- This is a synthetic-data prototype for clinician decision support, not production clinical software.
