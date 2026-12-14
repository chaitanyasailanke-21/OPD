# Implementation decisions

## Supabase for auth, data and realtime

The web app uses Supabase Auth, Postgres Row Level Security and Realtime so Nurse/Admin roles and operational state share one authorization boundary. Browser code receives only the project URL and anon key; server secrets remain server-side. This is a prototype schema and still requires live RLS review before real data use.

## No offline write queue or PWA

Clinical queue and bed changes need a current shared state and accountable staff identity. This prototype therefore requires a connection for staff data and writes. It does not cache or queue clinical mutations offline; the offline route says so directly.

## Section 8 rules before model output

Primer Section 8 vital thresholds are deterministic hard floors. Any model or text suggestion may raise urgency, never lower a rule floor. The Python Section 8 implementation remains unchanged and is the H1 validation authority.

## Expected-cost decisions

The H1 scorer assigns a much larger penalty to a missed emergency than to over-triage and defines an explicit ABSTAIN cost. Validation selects the action with the lowest expected cost from calibrated probabilities, then applies the rule floor. Validation results use a held-out later date window; training-only scores are labelled in-sample.

## Clinical authority and data

The UI is advisory. Qualified clinicians make clinical decisions and override decisions need a reason. Only synthetic demo data is shipped. Public arrival reports are explicitly self-reported and unverified; no patient phone number is collected.
