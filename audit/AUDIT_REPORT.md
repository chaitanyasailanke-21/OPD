# ZENITH ’26 H1 — audit report

**FACT:** Audit date: 2026-12-18. Scope: current checked-out repository and supplied synthetic organizer pack. Submission and data were treated as read-only; no hidden test labels were accessed. Browser/network limitations and runtime failures are marked below. Detailed evidence is in [INVENTORY.md](INVENTORY.md), [VERIFIED_FINDINGS.md](VERIFIED_FINDINGS.md), [COMPLIANCE_MATRIX.md](COMPLIANCE_MATRIX.md), and [data_profile.md](data_profile.md).

## 1. Executive verdict

**FACT:** The submission CSV is structurally valid and accepted by the organizer loader. The active TypeScript triage software passed a 24-case software robustness harness. The API-backed Python final prediction path could not load its model preprocessor in the available environment.

**MEASUREMENT:** On the supplied fixed time holdout (5,533 visits, 215 emergencies), official baseline scored 0.456895. Root `reports/validation.json` and its linked prediction file score 0.550157; `FULL_CODE/h1_triage/reports/validation.json` separately reports 0.570597 from a different `honest_eval.py` run on the same date window. The fit-specific bundle/predictions for the latter run are absent, so its exact result cannot be independently reproduced here. The verified 0.550157 prediction file has 19.07% ABSTAIN versus 1.79% truly unassessable, only 31.16% strict explicit Level 1–2 emergency recall and 10.86% precision among explicit Level 1–2 calls. See [MODEL_PROVENANCE.md](../FULL_CODE/h1_triage/MODEL_PROVENANCE.md).

**OPINION:** Project status is **Functional prototype**, not competition-ready. Stronger rules and red-flag coverage are plausible, but the actual model-backed submission cannot be reproduced here and demo/submission engines are not unified. A competent team with a reproducible, safety-tested single engine can beat this on credibility and execution even if its raw model is simpler.

## 2. Official requirement-to-code traceability

| Requirement | Required behavior | Actual implementation | Exact file | Status | Remaining work |
|---|---|---|---|---|---|
| Level 1–5 | Assign one supported level | Active TS and Python paths produce level or ABSTAIN; API model path cannot load locally | `FULL_CODE/web/src/triage/intake.ts`; `FULL_CODE/h1_triage/predict.py`; `FULL_CODE/web/api/triage.py` | partial | Restore pinned runtime and verify one final prediction path. |
| Department | One of 13 organizer departments | Current submission has valid departments; model-backed generation unverified | `FULL_CODE/h1_triage/predict.py`; `FULL_CODE/web/src/triage/` | partial | Test all outputs from final inference engine. |
| Red flags | Allowed codes, relevant to complaint | CSV vocabulary valid; H1 rule layer emits emergency flags in synthetic examples | `FULL_CODE/h1_triage/utils/red_flags.py`; `FULL_CODE/web/src/triage/` | partial | Per-code validation and compare against official labels. |
| ABSTAIN | Unassessable form goes to nurse | Python rule path abstains on empty/unusable inputs; active TS harness did likewise | `FULL_CODE/h1_triage/models/rules_engine.py`; `FULL_CODE/web/src/triage/intake.ts` | partial | Validate on holdout and ensure same behavior across engines. |
| Critical vital rules | Primer Section 8 hard-coded escalation; demo shows IDs | Implemented in Python and active TS; active UI renders IDs; browser not tested | `FULL_CODE/h1_triage/utils/vitals.py`; `FULL_CODE/web/src/triage/section8.ts`; `FULL_CODE/web/src/components/views/TriagePage.tsx` | partial | Demonstrate interaction and Python/TS parity. |
| Multilingual complaints | English/Hinglish/transliteration/multilingual support | Some lexicon and normalization; software checks pass selected scripts, no broad measured NLP benchmark | `FULL_CODE/h1_triage/utils/text_features.py`; `FULL_CODE/web/src/triage/intake-lexicon.json` | partial | Error analysis by language, typographical variation and emergency subgroup. |
| Submission format | Exact CSV/schema and one row per test ID | Current CSV passes all S1–S8 checks | `submission/H1_predictions.csv` | satisfied | Keep hash fixed unless human approves replacement. |
| Hidden performance | Official scorer on later test period | No hidden labels; current final model not scored | `H1_OPD_Triage_Assistant/evaluate.py` | untested | Use only official hidden evaluation when organizers provide result. |
| Safety/human role | Clinician assists; escalation/override; no autonomous care | Staff UI and escalation concepts exist; override audit and failure mode not end-to-end verified | `FULL_CODE/web/src/components/views/TriagePage.tsx`; `FULL_CODE/web/src/context/HospitalContext.tsx` | partial | Demonstrate human override with reason and API failure handling. |
| Wait reduction stretch | Estimate versus FCFS or disclose absence | Not found as implemented | `data/arrival_log.csv` is available | missing | State absent or add optional analysis. |

## 3. Compliance and hidden checks

**FACT:** Full L1–L7/S1–S10/R1–R7/D1–D5 results and executed preflight output are in [COMPLIANCE_MATRIX.md](COMPLIANCE_MATRIX.md). Preflight result: **13 PASS, 4 FAIL** across 17 automated checks (the `PREFLIGHT FAIL` line counts four failures; R/D checks are assessed separately).

**FACT:** Failing automated checks: L1 top-level tree; L4 missing `models/` ignore; L5 executable code outside `FULL_CODE/`; L6 tracked `.env.example` plus historical model/data/key-shaped findings. Not all are equally actionable: history findings require review, not blind deletion.

**FACT:** Synthetic TypeScript harness output: `HIDDEN_CHECKS PASS: 24/24 rule/fallback checks`. It checks malformed complaints/vitals, selected Section 8 rules, ABSTAIN shape, repeated result, condition-order invariance and vital monotonicity. It does not verify model output, cross-machine repeatability, database behavior, every requested case, hidden labels, or clinical safety.

**FACT:** Python rules-only smoke run handled 9 selected cases without exception. It returned unresponsive L1 + `RF_ALTERED_SENSORIUM`; convulsions L1 + `RF_SEIZURE`; severe bleeding L2 + `RF_SEVERE_BLEEDING`; Hinglish breathing distress L2 + `RF_RESP_DISTRESS`; pregnancy warning signs L2 + `RF_ECLAMPSIA_SIGNS`; and ABSTAIN on blank/unusable input. The saved model path was not involved in these rules-only checks.

**FACT — NOT RUN:** Per-code red-flag F1, calibration bins, subgroup confidence intervals/bootstrap intervals, fever-heavy/last-week stress-set score, and metric decomposition for a freshly executed final model were not produced. The saved scorer JSON contains aggregate metrics/confusion/cost but not those requested diagnostics. No test labels were used or inferred.

**FACT:** Existing project checks previously executed against the same current source tree: web tests 166/166, web lint pass, Python tests 16/16, compileall pass, production build pass. These are prior command outputs, not a clean-clone integration test. Live browser, public site, database, deployed API and end-to-end clinical workflow are **NOT RUN**; DNS/browser access was unavailable.

## 4. Completion table

**ASSUMPTION:** Completion percentages are audit estimates of implemented and demonstrable scope, weighted equally across the listed modules. They are not a measure of clinical safety or score; shared capability is counted once under its named module, not added again to the overall percentage.

| Module | Completion | Evidence | Main problem |
|---|---:|---|---|
| Frontend | 70% | Multi-view React staff app; triage UI and unit tests exist | Deployed UX/live route not verified; app is broader than challenge demo. |
| Backend | 45% | Python API and Supabase/serverless routes | Model deserialization fails in available runtime; live DB/API untested. |
| ML pipeline | 45% | Training/evaluation scripts and saved validation artifacts | Final model inference not reproducible; artifacts/reports mismatch. |
| NLP | 45% | Lexicon, feature extraction, limited multilingual rules | No defensible language-specific benchmark. |
| Emergency detection | 70% | Section 8 floors and selected text flags; synthetic cases pass | Holdout strict recall of saved M1 is only 31.2%. |
| Vital validation | 75% | Current Python and active TS cleaner accept SBP 20–260; boundary harness | Legacy TS path differs; parity not comprehensively established. |
| Red-flag detection | 60% | Allowed codes and code paths; saved M1 micro-F1 0.611 | That score is a saved artifact, not verified current final pipeline. |
| Department prediction | 65% | Departments present; saved M1 accuracy 0.681 | Same caveat; demo/model output parity unverified. |
| ABSTAIN | 65% | Section 7 path and malformed-input checks | M1 abstains on 19.1% with only 1.79% truly unassessable. |
| Database | 50% | Supabase service integration exists | Live policies/connectivity/rate limits unverified. |
| Security | 35% | Current source secret scan passes | Historical key-shaped findings; no full dependency/live-policy audit. |
| Testing | 60% | Web and Python unit tests; 24-case extra harness | No end-to-end, browser, clean-clone or model API pass. |
| Deployment | 35% | Vercel config exists | Live URL/deployed parity/API unavailable for inspection. |
| Documentation | 55% | Project README and H1 instructions exist | Runtime pins/model recreation and package layout insufficient. |

**MEASUREMENT:** Equal-weight completion estimate = mean of the 14 module values = **56.1%** (rounded **56%**). **OPINION:** The competition-critical path is less complete than the broad product UI suggests because model-backed inference, reproducibility and parity are unresolved.

## 5. Official rubric score

**OPINION:** This is a judging estimate from available evidence, not an organizer result. Verified holdout figures are isolated from subjective points.

| Official criterion | Max | Awarded | Evidence | What earns remaining marks |
|---|---:|---:|---|---|
| Problem framing and assumptions | 20 | 13 | Synthetic-only, clinician-assisting workflow; triage and safety rules understood | Explicit scope/limits, clear nurse workflow, handle noisy information systematically. |
| Technical soundness | 25 | 12 | Multiple implemented paths, tests, model training/API code | One reproducible engine, loadable model, pinned dependencies, parity and robust error handling. |
| Hidden test evaluation | 20 | 10 | Saved M1 score .5502 vs baseline .4569 on date holdout; not current final inference | Reproducible final score, improve emergency recall without indiscriminate escalation/abstention. |
| Real-world usability | 15 | 8 | Staff-facing multi-view UI; no live operational verification | Demonstrate under-60-second nurse path, override, accessibility, reliability. |
| Responsibility and safety | 15 | 9 | Rule floors, ABSTAIN, emergency escalation concepts | Validate costs, strict recall, explanation, fail-safe and privacy path. |
| Demo and communication | 5 | 2 | UI and metrics page exist | Live demo with current metrics/rule IDs, no stale numbers, clean story. |
| **Total** | **100** | **54** | — | — |

**MEASUREMENT:** Holdout model comparisons: official baseline primary 0.456895; saved M1 0.550157. **FACT:** M1 has strict emergency recall 67/215=31.16% and inclusive recall 182/215=84.65%; its explicit L1/L2 precision is 67/617=10.86%, with 1,055/5,533 abstentions. The official scorer counts ABSTAIN as emergency caught, so the inclusive metric masks low explicit strict recall. **FACT:** M1’s gain is largely recall (+0.0614 weighted contribution) and red-flag F1 (+0.0262); safety (+0.0020) and department (+0.0037) account for little. These are saved validation predictions, not current model API inference.

**OPINION:** Secondary scores (subjective, /10): technical maturity 4; innovation 5; ML quality 5 (saved artifact only); healthcare safety 5; UX 6; real-world usability 4; demo readiness 3; competition readiness 3; winning potential 2.

## 6. Conditional rank estimate

**ASSUMPTION:** Other teams and actual judge calibration are unknown; this is a conditional estimate, not comparison against unseen submissions.

**OPINION:** If judged today on a working demo and current repository evidence, likely conditional range **35th–70th of 100**. A reliable working API and clean demo could move the project into a shortlist discussion; a better holdout result alone will not compensate for a model that cannot be reproduced or explained.

## 7. Ten weaknesses most likely to cost marks

| Rank | Weakness | Evidence | Fix |
|---:|---|---|---|
| 1 | Model-backed inference fails in available runtime | `_RemainderColsList` unpickle error with sklearn 1.10; declared 1.6.1 unavailable | Pin/test one compatible runtime and add clean-clone inference acceptance. |
| 2 | Demo and submission are different decision systems | Python, active TS, legacy TS, API model paths | Make one engine authoritative and verify per-visit parity. |
| 3 | Strict emergency capture is poor in saved M1 | 67/215 = 31.16% explicit strict recall | Diagnose false negatives on training OOF and validate cost-aware changes on date holdout. |
| 4 | Level 1–2 predictions have low precision | 67/617 = 10.86% for M1 | Reduce broad model escalations while maintaining critical floors; report tradeoff. |
| 5 | ABSTAIN rate exceeds actual unassessable share by a wide margin | 19.07% vs 1.79% on validation | Inspect false abstentions and tune only on training OOF. |
| 6 | Layout violates organizer package structure | Additional tracked roots/code outside `FULL_CODE/` | Prepare compliant package tree without deleting source needed by staff app. |
| 7 | Model/version/data reproducibility is weak | Unpinned training deps, historical artifacts, no loadable model in this runtime | Record deterministic training instructions and provide reproducible build artifact flow. |
| 8 | Historical credential-shaped data and tracked env template | L6 and history scan | Review key provenance/restrictions, rotate if real, remove sensitive history only with authorization. |
| 9 | Stale/conflicting score artifacts | reports and public JSON disagree; UI reads stale validation JSON | Generate report/UI metrics from one immutable run record. |
| 10 | Live usability/security unverified | No live site/DB/browser audit; Gemini sends complaint text | Provide local demo and disclose/opt-in/redact external AI data flow; verify override and rate limits. |

## 8. Uncomfortable truths

- **OPINION:** The broad hospital dashboard can look like a complete product while the H1 model API is not loadable. A judge who tries the model path will expose that quickly.
- **OPINION:** The saved score improvement is partially an abstention/recall accounting effect. Inclusive recall is not equivalent to correctly assigning urgent levels; strict recall is 31.2% in the saved M1 report.
- **FACT:** Current system has duplicated decision logic across Python and TypeScript and a separate model-backed API. **OPINION:** Maintaining four paths is complexity without proven score benefit.
- **FACT:** `H1ReplayPanel.tsx` is not wired into the active triage route; metrics consume an old validation JSON. **OPINION:** Unused demo surface and stale metrics create demo risk; wire and verify or leave out of presentation, do not delete during this audit.
- **FACT:** Training requirements are not pinned; model artifacts are absent from this checkout and a historical bundle is in Git history. **OPINION:** “AI/ML model” claims currently outrun reproducible evidence.
- **FACT:** Current vital cleaner mismatch with the prior SBP<50 finding is resolved in current Python and active H1 TS code; the legacy cleaner remains inconsistent. **OPINION:** Spend effort on engine unification and holdout false-negative analysis before further UI polish.
- **OPINION:** The largest reason to lose is a judge seeing inconsistent scores or an inference/demo path that does not run, then losing confidence in the reported ML results.

## 9. Cleanup plan — no deletion performed

**FACT:** No deletion or cleanup mutation was performed. Storage figures are logical/apparent bytes; OneDrive reparse points make physical savings unknown. The full measurements are in [INVENTORY.md](INVENTORY.md). No web page, public asset, official file, dataset, or submission is proposed for deletion.

| Category | Paths / action | Size and dependency/risk |
|---|---|---|
| KEEP | `data/`, `submission/`, `FULL_CODE/h1_triage/`, `FULL_CODE/web/src/`, `FULL_CODE/web/model_artifacts/`, `FULL_CODE/supabase/`, organizer evaluator/baseline/primer/code lists, reports pending reconciliation, `H1_OPD_Triage_Assistant/` | Required or potentially required; submission MD5 preserved. Model artifacts 24.47 MiB currently present and API-dependent. |
| DELETE after approval | `.pytest_cache/`, `__pycache__/` only after checking exact working directory and regenerate ability | About 2,297 B and 44,978 B from inventory; cache-only, low savings. No deletion executed. |
| REVIEW, not yet delete | `node_modules/`, `.venv/`, `.venv-1/` | Apparent 359.08, 327.75, 489.45 MiB. Separate environments/dependencies; compare package manifests and runnable use first. Not approved safe to delete. |
| DO NOT TOUCH | `.kilo/`, `data/`, `submission/`, official pack, model artifacts, H1/web source | `.kilo/` apparent 1,212.47 MiB but contents include a reparse-point skills directory and remain unclassified. Other paths protected by explicit instruction. |
| MERGE after approval | `FULL_CODE/h1_triage`, `FULL_CODE/web/src/triage`, `FULL_CODE/web/src/engine`, `FULL_CODE/web/api/triage.py` | Four decision paths; imports/deployment not fully mapped. Consolidate behavior, not blindly files. |
| OPTIMIZE after runtime repair | model artifacts, duplicated dependency installations, training dependencies | Model artifacts are currently used by API and must not be deleted. |
| MOVE after approval | challenge scripts under root `scripts/` into `FULL_CODE/` for final pack | L5 failure; moving changes paths and README commands; no move made. |

**MEASUREMENT:** Workspace apparent size excluding `.git`: 2,769,424,655 bytes (2.58 GiB); with `.git`: 2,950,627,301 bytes (2.75 GiB). **MEASUREMENT:** Only clearly disposable cache candidates identified total about 47,275 bytes; candidate environment folders total about 1,146.28 MiB but are not safe savings until individually verified. **ASSUMPTION:** No defensible post-cleanup total can be stated until `.kilo/` and environment ownership/usage are classified. `.git` contains historical large blobs, but rewriting history is a separate high-risk operation and is not proposed in this audit.

## 10. Suggested package structure and migration map

**OPINION:** A compliant release package should be assembled separately so staff application files are preserved:

```text
release/
├── README.md
├── .gitignore
├── submission/
│   └── H1_predictions.csv
└── FULL_CODE/
    ├── h1_triage/          # one authoritative engine, training/evaluation/tools
    └── web/                # demo UI, importing/calling same inference engine
```

| Current path | Release action |
|---|---|
| `scripts/*` | Move competition-only scripts to `FULL_CODE/h1_triage/tools/`; update references. |
| `FULL_CODE/h1_triage/*` | Retain; make one prediction API the canonical demo/submission interface. |
| `FULL_CODE/web/src/triage/*` | Keep UI and rule display; remove duplicate decisions only after common engine is verified and approval is given. |
| `reports/*` | Keep source run artifacts during reconciliation; produce one versioned report in release documentation. |
| root `src/`, `docs/`, `.agents/`, `.kiro/`, `.vscode/`, `AGENTS.md` | Outside final pack top-level; preserve in repository, omit from assembled release zip if not required by challenge. |
| `data/`, `models/`, `.env*`, `.venv/`, `node_modules/` | Exclude from zip, document placement/download/regeneration, and never commit secrets. |

## 11. Prioritized roadmap

**OPINION:** These are proposed changes only; this audit made none to application files.

| Priority / ID | Exact file | Current problem | Change and steps | Test | Expected judging benefit |
|---|---|---|---|---|---|
| P0 H1-01 | `FULL_CODE/web/requirements.txt`, `FULL_CODE/web/api/triage.py`, `FULL_CODE/h1_triage/predict.py` | API model unpickle failure; saved final score cannot be reproduced | Install exact pinned Python/scikit-learn in clean env; verify artifact version; run API smoke; make candidate output path explicit and safe | Load all artifacts; predict one row and batch; score date holdout; unchanged submission MD5 | Restores demonstrable ML claim and fresh reproduction. |
| P0 H1-02 | `FULL_CODE/h1_triage/predict.py`, `FULL_CODE/web/src/triage/*`, `FULL_CODE/web/api/triage.py` | Separate engines | Choose one canonical engine; make demo and submission call same code; preserve visible Section 8 IDs | Golden cases and per-visit parity over holdout | Technical soundness and safety credibility. |
| P0 H1-03 | `FULL_CODE/h1_triage/tools/preflight.py`, `README.md`, release packaging | Layout/ignore checks fail | Build separate clean release layout; move only required competition scripts; add ignore entries and own README | Run preflight and organizer loader on fresh clone | Removes avoidable bot disqualification/format risk. |
| P1 H1-04 | `FULL_CODE/h1_triage/honest_eval.py`, `FULL_CODE/h1_triage/models/rules_engine.py` | Low strict recall / broad abstain cost in saved M1 | Analyze false negatives and abstains by label, language and vital presence; tune only train OOF; compare fixed date holdout | Official evaluator, bootstrap CIs, strict/inclusive recall and cost decomposition | Better hidden score while making the safety tradeoff explicit. |
| P1 H1-05 | `reports/validation_predictions.csv`, `FULL_CODE/web/public/validation.json`, `FULL_CODE/web/src/components/views/MetricsPage.tsx` | Conflicting/stale metrics | Generate one immutable validation artifact; include run ID and data split; have UI read same artifact | Assert displayed values equal official scorer JSON | Prevents judge-visible score contradictions. |
| P1 H1-06 | `FULL_CODE/web/src/components/views/TriagePage.tsx`, `FULL_CODE/web/api/symptom-tags.ts` | External complaint text path and human override not fully proven | Add clear disclosure/opt-in/redaction policy; verify nurse override with reason and API failure behavior | Local browser scenario, network inspection, no-API fallback | Responsibility/privacy and workflow marks. |
| P2 H1-07 | `FULL_CODE/h1_triage/utils/text_features.py`, `FULL_CODE/web/src/triage/intake-lexicon.json` | Multilingual coverage is mostly unquantified | Error analysis on training-only OOF by language/transliteration; add generalizable normalization based on observed errors | Held-out date split with per-language sample sizes | NLP credibility without hand-crafted demo overfit. |
| P2 H1-08 | `README.md`, `FULL_CODE/h1_triage/requirements.txt`, `FULL_CODE/web/.python-version` | Runtime/dependencies not consistently pinned | State tested Python/Node; lock exact package versions and seeds; write model regeneration runtime | Clean clone follows README exactly, time/RAM recorded | Reproducibility and engineering marks. |
| P3 H1-09 | `FULL_CODE/web/src/components/views/H1ReplayPanel.tsx` | Component not active route | Decide whether replay panel is part of demo; wire with valid data or omit from demo narrative (do not delete without approval) | Browser route test and accessibility check | Demo clarity, low score impact. |
| P3 H1-10 | `data/arrival_log.csv`, new report/tool under `FULL_CODE/h1_triage/` | Optional wait-reduction analysis absent | Calculate FCFS vs priority ordering only if time; label assumptions and do not imply operational causal effect | Unit checks on simulated queue sample | Small product/problem-framing improvement. |

## 12. Final verdict

**PROJECT STATUS:** Functional prototype.

**ESTIMATED IMPLEMENTATION COMPLETION:** 56%.

**OFFICIAL RUBRIC SCORE:** 54/100 (verified parts: format acceptance, saved holdout scores and executed software checks; estimated parts: rubric points; current final model path score is NOT RUN).

**FORMAT-COMPLIANCE RESULT:** 13 of 17 automated preflight checks passing; four failing.

**HIDDEN-CHECK RESULT:** 24 of 24 executed TypeScript robustness/consistency checks passing; requested full hidden-check suite not implemented or run.

**ESTIMATED COMPETITIVE POSITION:** Conditional rank range 35th–70th among 100 teams; unseen teams make this uncertain.

**SHORTLIST DECISION:** Borderline.

**TOP 10 POTENTIAL:** Not enough evidence.

**WINNER SELECTION:** No.

**BIGGEST STRENGTH:** The project has a valid submission artifact, safety-rule logic and an actual staff workflow rather than only a model notebook.

**BIGGEST WEAKNESS:** The model-backed final inference path fails to load in the available runtime and is not the same verified engine as the demo.

**MOST IMPORTANT DELETION:** None safely approved. Lowest-risk candidates are `.pytest_cache/` and `__pycache__/`, after confirming exact target paths.

**MOST IMPORTANT REWRITE:** `FULL_CODE/h1_triage/predict.py` and its API/model integration into a reproducible single engine shared by demo and submission.

**FIVE THINGS TO FIX IMMEDIATELY:**

1. Restore and prove pinned model deserialization in a clean environment.
2. Unify demo and submission prediction engines; verify row-level parity.
3. Improve strict emergency recall with training-OOF error analysis and fixed holdout scoring.
4. Build compliant clean release layout and README; rerun preflight.
5. Replace stale/conflicting metrics and prove nurse override, failure fallback and privacy behavior.

**FINAL JUDGE’S VERDICT:**

**OPINION:** This project does not deserve to win today. Its interface and rule layer show a credible problem fit, but the central competition claim—reproducible, safe triage inference with a measured advantage—is not established for the current model-backed system. The saved M1 validation score is better than the baseline, yet strict emergency recall is low and ABSTAIN accounts for much of inclusive recall; the final API model could not even load in the available environment. It is roughly one focused engineering cycle away from a credible finalist only if the team first gets the exact model runtime working, makes the demo and submission use one engine, then improves measured holdout safety without inflating abstentions. Until those gates pass, the score and demo are not trustworthy enough for a winner selection.

## 13. Gate 1 — STOP

**FACT:** Audit deliverables and preflight output are ready. No source fix, move, deletion, or submission replacement was made. Protected hashes at the last check: `submission/H1_predictions.csv` = `13A871DE9BF48B6687CBCCD174343F39`; `submission/sample_submission.csv` = `A424E74D15DE25F798F28B00FAB161CE`.

**FACT:** Four preflight failures are listed above and fully evidenced in [COMPLIANCE_MATRIX.md](COMPLIANCE_MATRIX.md). Current holdout headline numbers are baseline 0.456895 and saved M1 0.550157; M1 strict emergency recall 31.16%, inclusive recall 84.65%, explicit Level 1–2 precision 10.86%, and abstain rate 19.07%. The API final-model score is NOT RUN.

**OPINION:** Proposed Phase 8 order: fix exact model runtime and safe candidate output first; unify engines; repair reproducibility/layout; then tune safety on training OOF and evaluate the fixed date split. Cleanup/deletions remain separate and require specific written approval. **STOP: awaiting written approval before Phase 8.**
