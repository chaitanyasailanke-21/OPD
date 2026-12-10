# Design System — Government Hospital TriageIQ

> Version: V0 baseline — applies to all V0–V12 task groups.
> Any design tool suggestion conflicting with these rules is ignored.

---

## 1. Brand colours

| Token | Hex | Use |
|---|---|---|
| `--color-action` | `#0B5FA5` | Primary buttons, links, visible focus rings |
| `--color-triage-l1` | `#D32F2F` | Level-1 triage badge only |
| `--color-triage-l2` | `#F57C00` | Level-2 triage badge only |
| `--color-triage-l3` | `#FBC02D` | Level-3 triage badge only |
| `--color-triage-l4` | `#388E3C` | Level-4 triage badge only |
| `--color-triage-l5` | `#1976D2` | Level-5 triage badge only |
| `--color-bed-free` | `#2E7D32` | Bed-free status (always + text/icon label) |
| `--color-bed-occupied` | `#C62828` | Bed-occupied status (always + text/icon label) |
| `--color-bed-held` | `#8A94A0` | Bed-held status (always + text/icon label) |

Triage colours appear **only** on triage badges, never on arbitrary UI elements.
Bed colours **must** always be paired with a visible text or icon label — colour is never the sole signal (WCAG 1.4.1).

---

## 2. Neutral palette

The existing neutral grey ramp in `src/index.css` (`--color-background`, `--color-surface`, `--color-surface-muted`, `--color-text`, `--color-text-muted`, `--color-border`) is the neutral system. No purple, teal, or brand gradients are used.

---

## 3. Typography

- **Font:** Inter (400/500/600/700). Noto Sans Telugu is loaded for Telugu content. Plus Jakarta Sans is **not** used.
- **Base size:** 16px.
- **Minimum touch target:** 44 × 44 px.
- **Contrast:** ≥ 4.5:1 for all text against its background (WCAG AA). Verified in `src/index.css` comment.

---

## 4. Flat design rules

- Borders: 1 px, `--color-border` token.
- Radius: `--radius-card: 8px` on cards; `--radius-control: 6px` on inputs/buttons.
- **No gradients.** No glass/frosted effects. No `blur()` backgrounds.
- **No emoji** in UI text.
- **No stock photos.** Images are either DEMO-labelled synthetic or the bundled hospital emblem.
- **No marketing phrases** ("world-class", "state-of-the-art", etc.).

---

## 5. Modes and responsiveness

- **Light and dark mode:** activated via `.dark` class on `<html>`. Tokens have both values.
- **Keyboard navigation:** all interactive elements reachable by Tab; focus rings use `--color-action`.
- **Minimum viewport:** 320 px wide.
- **`prefers-reduced-motion`:** animations and transitions respect this media query.

---

## 6. Scope guard

No change to `src/engine/` logic (R01–R13, escalate-only, abstention) is ever permitted.
New features may **call** the engine but never weaken it.