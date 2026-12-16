# Known limits

## Browser-unverified features hidden from the demo

These features have not been verified in a real browser or against live Supabase. Their entry points were hidden so the demo does not present them as working.

| Feature | Current visibility | Verification needed |
|---|---|---|
| Public pre-arrival form and case-status page | `/arriving` and `/arriving/status/:code` routes and navigation entry points are hidden. | In a review build with these routes re-enabled, open `/arriving`, submit a synthetic DEMO arrival with location denied, note the case code, then open its status page and confirm only stage and provisional level are shown. |
| Driver location link | `/driver/:token` route and ambulance trip entry points are hidden. | In a review build with the routes re-enabled, sign in as staff, create a DEMO trip, open its one-time link on a phone, grant location permission, verify the pin moves, mark Arrived, and confirm sharing stops. Also try an expired token. |
| Ambulance map card and realtime map | Removed from the Triage demo; Ambulances is hidden from staff navigation and routing. | In a review build with the card and staff route re-enabled, sign in as staff, open Triage and the ambulance map, create a DEMO trip in a second browser window, and confirm location and estimated ETA update. |

The verification steps above cannot be completed in the current build because the corresponding entry points are intentionally hidden. No live-browser, phone, or Supabase result is claimed.
