# Raw rules adapter demo outputs

All cases below are synthetic **DEMO** inputs. Outputs were produced in this session by `FULL_CODE/web/src/triage/intake.ts` (`triageRaw`); no model tuning or validation scoring was performed. The evaluator is rules-only. Blank departments are shown as `Department: see Replay` in the UI.

| Case | DEMO input | Level | Department | Section 8 rules | Red flags | Notes |
|---|---|---:|---|---|---|---|
| A | 58 y man; `chhati noppi, ghabrahat, sweating`; pulse 128; SpO₂ 91%; SBP 94 | 2 | Emergency/Casualty | `SPO2_DANGER_92` | `RF_CHEST_PAIN_CARDIAC` | Text flag and low oxygen rule both present. |
| B | 34 y adult; `bukhar`; BP 0/0; temperature entered as 96 | 4 | General Medicine | None | None | BP is missing; 96 is converted from °F to 35.6 °C. |
| C | 28 y pregnant; severe headache, blurred vision; BP 164/112 | 2 | Emergency/Casualty | `SBP_PREG_160`, `DBP_PREG_110` | `RF_ECLAMPSIA_SIGNS` | Pregnancy danger flag and both BP floors appear. |
| D | 6-month-old; fever 38.9 °C; feeding poorly | 4 | Paediatrics | None | None | This is older than the primer's under-3-month infant fever rule; no matching danger phrase was present. |
| E | 30 y; `saanp ne kaata`; no vitals | 2 | Emergency/Casualty | None | `RF_SNAKEBITE` | Text red flag escalates to Level 2. |
| F | 62 y diabetic; `gas, pet mein jalan, sweating`; no vitals | 4 | General Medicine | None | None | Informative complaint; no ABSTAIN. |
| G | 24 y; `zukaam, halka bukhar`; pulse 76; BP 118/76; SpO₂ 98%; temperature 37.6 °C | 4 | General Medicine | None | None | Informative complaint with four usable vitals; no ABSTAIN. |
| H | 40 y; blank complaint; SpO₂ 98% only | ABSTAIN | Department: see Replay | None | None | Section 7 unassessable case; UI message: “Cannot assess. Send to nurse now.” |
| Miss 1 | 40 y; `breathing difficulty, cannot breathe`; no vitals | 2 | Emergency/Casualty | None | `RF_RESP_DISTRESS` | Expected symptom flag is detected. |
| Miss 2 | 28 y pregnant; severe headache, blurred vision; BP 150/100 | 2 | Emergency/Casualty | `SBP_PREG_AMBER`, `DBP_PREG_AMBER` | `RF_ECLAMPSIA_SIGNS` | Danger symptom triggers the flag; amber pregnancy rules remain visible. |
| Miss 3 | 35 y; fever for 4 days, bleeding gums, severe abdominal pain, persistent vomiting, lethargy | 2 | Emergency/Casualty | None | `RF_ACUTE_ABDOMEN`, `RF_DENGUE_WARNING` | Dengue warning pattern is detected; acute-abdomen pattern also matches. |
| Miss 4 | 50 y man; SMS-style `cp sweating`; no vitals | 4 | General Medicine | None | None | **Odd / missed:** `cp` alone is not in the Python pattern export and produces no chest-pain flag. No pattern was added in this task. |

## Limits observed

The rules-only evaluator produces Level 4 for the infant fever case at 6 months because the implemented Section 8 infant temperature rule covers under 3 months. It also does not recognize the short `cp` abbreviation. These outputs are reported without changing thresholds or adding patterns. ABSTAIN is emitted for the blank-complaint, one-usable-vital case only.
