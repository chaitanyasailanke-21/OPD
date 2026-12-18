# Security notes

## Current protections

- Staff sign-in uses Supabase Auth. A staff ID is mapped to an internal email; the browser sends the password only to Supabase Auth and does not store it in app state or a `VITE_` variable.
- The app accepts only `nurse` and `admin` from the JWT `app_metadata.role` claim. User-editable metadata is ignored. Route guards deny routes outside each role's allowlist.
- The browser client is initialized only from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The anon key is public by design. A service-role key must remain server-side and is not used by the browser app.
- The Supabase schema enables RLS on each table. Staff policies protect visits, beds and ambulance trips. Anonymous clients have no table read policy for patient records. Anonymous pre-arrival creation is constrained by table checks and exposes no select policy; public status lookup returns only stage and provisional level.
- The client limits a sign-in form to five failures followed by a 15-minute lockout, in addition to Supabase's auth limits. It signs out after 10 idle minutes with a 60-second warning and clears app cache entries.
- Login audit entries omit passwords. Failed attempts contain only the entered staff ID and a fixed action label. The policy delta permits anonymous inserts only when `actor` and `details` are null and `action`/`target` are the fixed failed-login values; it adds no public audit read, update or delete permission.
- `npm run build` scans readable files in `dist/` for configured password/service/Gemini secrets, the service-role marker, demo-mode markers, and preview-auth markers.

## Public-form abuse controls (SQL delta pending)

`FULL_CODE/supabase/003_limit_anon_inserts.sql` is a proposed SQL delta and has not been run. It replaces permissive anonymous insert checks with field length, enumeration, age, honeypot, phone-like-number and email checks. A database trigger counts anonymous pre-arrival and contact submissions together, allowing at most five attempts per hashed client token in a rolling ten-minute window. It hashes the supplied `x-client-token` header or a gateway-provided IP header fallback and stores only the digest and timestamp. This PostgreSQL approach was chosen because it protects direct PostgREST inserts at the database boundary and does not depend on Vercel's per-instance in-memory state. It is still a prototype limiter: clients may rotate a self-supplied token, gateway header behavior must be confirmed, and shared NAT addresses may share a limit.

`FULL_CODE/supabase/009_security_hardening.sql` is an additional proposed migration. It replaces the permissive anonymous INSERT policies for pre-arrival/contact with validated guards and adds a per-staff persistent budget for optional AI requests (10 per rolling 10 minutes). The endpoint fails closed if this migration has not been applied. The migration is **not applied**; current live RLS and rate limiting remain unverified.

Both public forms include a visually hidden `website` honeypot; a filled value is rejected in the UI and by database validation. **TODO:** add a server-verified CAPTCHA hook if abuse warrants it; no CAPTCHA provider or third-party dependency is included. Live behavior remains UNVERIFIED until the owner applies the SQL deltas and runs `npm run live:checks`.

## Optional third-party symptom tagging

The optional Gemini symptom-tag endpoint is off unless a caller explicitly sends `consentToExternalProcessing: true`. The browser helper also requires an explicit `consentToExternalProcessing: true` argument and redacts common email, phone, 12-digit ID and self-introduced name patterns before its request. The server independently repeats redaction before sending only the redacted complaint text to Gemini; known conditions, medication lists, visit IDs, vitals and names are not included in the prompt. The endpoint validates the caller's staff JWT/role, applies the proposed database-backed per-staff request budget, filters output to the fixed symptom-tag vocabulary, and fails closed when the budget RPC is unavailable. The current UI does not call this optional helper. Name detection is pattern-based and cannot guarantee de-identification; the feature must remain off unless staff explicitly opts in and reviews the text.

`FULL_CODE/web/vercel.json` adds a scoped CSP for the observed font, map tile, Supabase and API origins, HSTS, and additional browser policy headers. The policy retains `unsafe-inline` for the current inline theme bootstrap and styles. Deployment response headers have not been verified against the live host; run the deployment header check after deployment.

Security changes in this phase are source-level only. No SQL was executed against Supabase, and no live production changes were made.

## Setup state and limits

`FULL_CODE/supabase/schema.sql` describes the intended project schema; `FULL_CODE/supabase/live_checks_delta.sql` contains the narrow policy changes used by the live checks. The project owner must disable public email sign-ups and provision only the Nurse and Admin accounts with protected `app_metadata` roles. Staff seeding passed, and the owner reports all eight live RLS checks now pass. Browser login, role-route behavior, and Realtime between separate browser windows are not independently verified here.

This is an educational prototype, not a production medical record system. It has not received an independent security audit, penetration test, privacy assessment or clinical safety certification. RLS, auth limits, database functions, deployment settings and data retention require review before use with real patient information. Use synthetic demo data only. Clinical decisions remain with qualified staff.

## S8 verification status (2026-12-15)

| Protection | How it was tested | Result | Date |
|---|---|---|---|
| Login | `npm run live:checks` attempts nurse sign-in using its runtime environment | UNVERIFIED — stopped at nurse authentication before any checks ran | 2026-12-15 |
| Roles | Playwright browser checks requested for Nurse/Admin route access; not yet runnable because Playwright installation was unavailable | UNVERIFIED | 2026-12-15 |
| Row-level security | `npm run live:checks`; requires successful Nurse/Admin authentication before it probes policies | UNVERIFIED — probes did not run | 2026-12-15 |
| Audit log | `npm run live:checks`; requires successful auth and an audit row | UNVERIFIED — probes did not run | 2026-12-15 |
| Secret scan (S2) | `npm run scan:secrets` | FAIL — scanner reported a long JWT-looking string in `FULL_CODE/web/dist/assets/index-CGCq3rnG.js:21`; value intentionally not printed. Could be a false positive and needs safe source-level investigation. | 2026-12-15 |
| Five-attempt lockout | Requested Playwright test with mocked wrong-password responses | UNVERIFIED — browser test not yet installed/run | 2026-12-15 |
| Idle sign-out | Requested Playwright fake-clock test at 9 and 10 minutes | UNVERIFIED — browser test not yet installed/run | 2026-12-15 |
| Anonymous insert limits (S3) | `npm run live:checks`; requires auth first in the current script | UNVERIFIED — probes did not run; SQL delta remains unapplied unless owner confirms otherwise | 2026-12-15 |

### Known limits

This is a prototype with no independent security audit, penetration test, privacy assessment, or clinical safety certification. Gemini receives complaint text unless the S9 redaction work is applied and verified. The Supabase service-role key is limited to local scripts and must never be exposed to the browser or committed. The live-check run in this session stopped at Nurse authentication, so no live Supabase policy result is asserted.

The live-check script reported only that nurse authentication failed; it does not reveal a safe provider error code or HTTP status. This run does not prove a missing RLS policy, database function, or role claim, so no speculative SQL delta was added. Diagnose the staff account or local environment first, then rerun `npm run live:checks`.

