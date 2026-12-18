# Known limits

## Location and browser verification

The location and ambulance entry points are restored. Live behavior remains UNVERIFIED until the SQL delta is applied and the browser flow is exercised against Supabase.

| Feature | Current visibility | Verification needed |
|---|---|---|
| Public arrival submission | `/arriving`; consent captures an initial point and the status page starts updates. | Open `/arriving`, submit a synthetic entry with location denied and confirm the form still submits; repeat with consent and confirm the staff Arriving map receives updates. |
| Public location RPC | Requires `FULL_CODE/supabase/004_prearrival_live_location.sql` run once in the Supabase SQL Editor. | Confirm the status page location moves on the staff map; stop sharing and confirm updates stop; mark Arrived and confirm coordinates are cleared. |
| Driver location link | `/driver/:token`; one-time token, six-hour expiry, browser geolocation and five-second updates. | Sign in as staff, create a real trip, open its one-time link on a phone, grant location permission, verify the pin moves, mark Arrived, then test an expired link. |
| Staff arrival and ambulance maps | Arriving panel and ambulance mini-map are on Triage; full map is `/staff/ambulances`. Only Supabase trip and pre-arrival rows are shown; no simulated trips are generated. | Open Triage and Ambulances in two browser windows and confirm fresh locations and ETA updates appear in both. |

Browser, phone and live Supabase checks have not been performed here. The page computes straight-line ETA from consented coordinates and an assumed transport speed; it is not a traffic-aware route estimate.
