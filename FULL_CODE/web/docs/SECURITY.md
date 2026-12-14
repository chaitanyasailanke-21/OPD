# Security notes

## Current protections

- Staff sign-in uses Supabase Auth. A staff ID is mapped to an internal email; the browser sends the password only to Supabase Auth and does not store it in app state or a `VITE_` variable.
- The app accepts only `nurse` and `admin` from the JWT `app_metadata.role` claim. User-editable metadata is ignored. Route guards deny routes outside each role's allowlist.
- The browser client is initialized only from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The anon key is public by design. A service-role key must remain server-side and is not used by the browser app.
- The Supabase schema enables RLS on each table. Staff policies protect visits, beds and ambulance trips. Anonymous clients have no table read policy for patient records. Anonymous pre-arrival creation is constrained by table checks and exposes no select policy; public status lookup returns only stage and provisional level.
- The client limits a sign-in form to five failures followed by a 15-minute lockout, in addition to Supabase's auth limits. It signs out after 10 idle minutes with a 60-second warning and clears app cache entries.
- Login audit entries omit passwords. Failed attempts contain only the entered staff ID and a fixed action label.
- `npm run build` scans readable files in `dist/` for configured password/service/Gemini secrets, the service-role marker, demo-mode markers, and preview-auth markers.

## Setup state and limits

`FULL_CODE/supabase/schema.sql` describes the intended project schema; `FULL_CODE/supabase/live_checks_delta.sql` contains policy changes needed for live verification. The project owner must disable public email sign-ups and provision only the Nurse and Admin accounts with protected `app_metadata` roles. The live verification command did not complete, so authentication, RLS behavior and Realtime subscriptions are not claimed as verified.

This is an educational prototype, not a production medical record system. It has not received an independent security audit, penetration test, privacy assessment or clinical safety certification. RLS, auth limits, database functions, deployment settings and data retention require review before use with real patient information. Use synthetic demo data only. Clinical decisions remain with qualified staff.
