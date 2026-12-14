# Project handoff

Updated: 2026-12-14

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
