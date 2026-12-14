# Design system

## Color

- Brand actions, links, active navigation and keyboard focus use deep green `#14532D` (the public page brand).
- Other surfaces use neutral greys in both themes.
- Severity colors belong to triage badges; free/held/occupied colors belong to the bed board.
- Do not use gradients, glows, decorative blobs, emoji map markers or stock photography.

## Layout and type

- Staff pages use a responsive two-column shell: a fixed-width sidebar and a flexible content area. On small screens the sidebar becomes a slide-over.
- Use one-pixel borders, eight-pixel card corners and the Tailwind spacing scale.
- Body copy is at least 14px; compact labels are at least 12px. Interactive targets are at least 44px tall.
- Respect `prefers-reduced-motion`, keep visible keyboard focus, and preserve dark mode.

## Clinical interface

- Every clinical screen states “Decision support only. A clinician decides.”
- Display Level 1–5 colors only on triage badges and bed status colors only on the bed map.
- Show Section 8 rules as hard floors. Model output cannot lower urgency.
- Display emergency guidance for 108 and 112 only. Do not display a facility address or contact details.

## Current implementation gaps

The current app has a legacy page-level color palette and several small text utilities outside the staff shell. This document describes the target; run a full route-by-route contrast and responsive check before claiming the UI acceptance criteria complete.
