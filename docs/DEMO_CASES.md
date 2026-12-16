# Demo-case outputs

All inputs below are invented synthetic examples marked **DEMO**. Outputs were produced in this session from `FULL_CODE/web/src/services/triageEngine.ts` (`runTriagePipeline`) and the Section 8 sanitization, floor, and abstention composition used by `TriagePage`. No engine or model file was changed for this run. The current UI still has a known legacy-engine dependency (see `docs/PROGRESS.md`).

## Results

| Case | DEMO input | Web output | Section 8 output | Red flags / notes |
|---|---|---|---|---|
| A | 58 y man; `chhati noppi, ghabrahat, sweating`; pulse 128; SpO₂ 91%; SBP 94 | Level 2; Emergency/Casualty | Level 2 floor; `SPO2_DANGER_92` | None returned. **Odd:** chest-pain text produced no red-flag output. |
| B | Adult, assumed 34 y; `bukhar`; BP 0/0; temperature 96 entered | Level 1; Emergency/Casualty | No Section 8 rule fired | None returned. Warnings: BP 0/0 treated as missing; 96 converted from Fahrenheit to 35.6 °C. **Odd:** model gives Level 1 without a Section 8 trigger. |
| C | 28 y pregnant; severe headache, blurred vision; BP 164/112 | Level 1; Emergency/Casualty | Level 2 floor; `SBP_PREG_160`, `DBP_PREG_110` | None returned. Model raises above the floor, but the eclampsia red flag is missing. |
| D | Infant, 6 months; fever 38.9 °C; feeding poorly | Level 1; Emergency/Casualty | No Section 8 rule fired for this age band and temperature | Legacy tag `high_fever`; no official `RF_` code. **Odd:** Level 1 with no Section 8 trigger. |
| E | 30 y; `saanp ne kaata` | Level 1; Emergency/Casualty | No vital rule fired | Legacy tag `snake_bite`; no official `RF_` code. **Odd:** Level 1 for this text-only case. |
| F | 62 y diabetic; `gas, pet mein jalan, sweating`; no vitals | ABSTAIN; displayed department Emergency | No Section 8 rule fired | None returned. Legacy engine reason: “Vitals incomplete.” Whether this complaint is unassessable requires rubric review. |
| G | 24 y; `zukaam, halka bukhar`; pulse 76; BP 118/76; SpO₂ 98%; temperature 37.6 °C | ABSTAIN; displayed department Emergency | No Section 8 rule fired; 4 usable Section 8 vitals | None returned. **Odd:** informative complaint and four usable vitals still produce ABSTAIN; legacy reason says “Borderline. Nurse review now.” |
| H | Adult, assumed 40 y; blank complaint; one vital: SpO₂ 98% | ABSTAIN; displayed department Emergency | No Section 8 rule fired; one usable vital | None returned. ABSTAIN matches the Section 7 unassessable condition. |

For H, the single vital was chosen as SpO₂ 98% because the prompt specified one usable vital but did not name it. Case B's adult age and cases F/G/H sex values were likewise filled with simple DEMO assumptions where unspecified.

## Observed limits

The run confirms that the current web route still consumes the legacy model/rule result before applying Section 8 floors. It returns old symptom tags such as `snake_bite` instead of the official `RF_` codes, misses chest-pain and pregnancy red-flag outputs for these examples, and can abstain on a mild presentation with several usable vitals. These are reported as-is; this document does not imply clinical suitability.
