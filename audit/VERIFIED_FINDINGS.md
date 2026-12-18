# Verified findings

**FACT:** Read-only evidence digest for the ZENITH H1 audit on 2026-12-18. Full evidence: [INVENTORY.md](INVENTORY.md), [data_profile.md](data_profile.md), `*_score.json`, and the executed [hidden_checks.ts](hidden_checks.ts). This is not clinical validation.

## Repository and submission

- **FACT:** Requested branch is `codex/compliance-fixes`; pre-existing modifications/untracked files were present before this audit and were preserved.
- **FACT:** Submission prediction MD5 before/after phases: `13A871DE9BF48B6687CBCCD174343F39`; sample MD5: `A424E74D15DE25F798F28B00FAB161CE`. Both stayed unchanged at the phase boundary.
- **FACT:** Official loader accepts `submission/H1_predictions.csv`; 8,872 unique test IDs and all required columns/vocabularies validate. Official scorer ran on saved validation predictions.
- **MEASUREMENT:** Preflight has 4 failures: challenge top-level layout; missing `models/` ignore rule; tracked code outside `FULL_CODE/`; tracked `.env.example` plus historical 57 MiB model, historical organizer data and two key-shaped historical hits. Existing working tree is not a fresh-clone challenge package.
- **FACT:** README is project-authored but lacks sufficiently pinned runtime/model regeneration instructions; default prediction script writes into protected `submission/` unless `--out` is overridden.

## Metrics and runtime

- **MEASUREMENT:** Date holdout 2026-08-23–29, 5,533 visits / 215 emergencies. Official baseline: primary 0.456895, safety 0.416208, inclusive emergency recall 0.539535, department accuracy 0.643909, red-flag micro-F1 0.348718, strict Level 1–2 recall 113/215 (0.5256), explicit Level 1–2 precision 113/199 (0.5678), 73 abstentions (1.32%).
- **MEASUREMENT:** Saved M1 project predictions: primary 0.550157, safety 0.419570, inclusive recall 0.846512, department accuracy 0.680600, red-flag micro-F1 0.610526, strict recall 67/215 (0.3116), explicit Level 1–2 precision 67/617 (0.1086), 1,055 abstentions (19.07%). M1 is a saved artifact, not the currently model-backed final pipeline.
- **FACT:** `FULL_CODE/h1_triage/reports/validation.json` separately records 0.570597 from the `honest_eval.py` run documented on 2026-12-14; root `reports/validation.json` records 0.550157 from `scripts/reproduce.py` on 2026-12-15. Both specify the Aug 23–29, 5,533-visit holdout, but their raw prediction artifacts/model runs differ. The fit-specific bundle from the latest submission run is absent, so the two scores cannot be tied to one model byte hash. Details: [MODEL_PROVENANCE.md](../FULL_CODE/h1_triage/MODEL_PROVENANCE.md).
- **FACT:** Official baseline beats all-ABSTAIN (0.2254) on this holdout. M1 gains 0.093262 primary score vs baseline, mainly recall (+0.0614 weighted) and red-flag F1 (+0.0262); safety gain +0.0020 and department +0.0037. Its strict recall is lower and over-triage/abstention costs are high.
- **FACT:** Current API model inference could not load the preprocessor in the available sklearn 1.10 environment (`_RemainderColsList` unpickle error); declared artifact pin is sklearn 1.6.1 and that runtime is not installed. No final-model score was measured.
- **MEASUREMENT:** Active TS hidden-check harness: 24/24 checks passed on 2026-12-18, including malformed text/vitals, Section 8 escalations, ABSTAIN shape, repeated prediction, condition-order invariance, and adding critical SpO2. Python rules-only smoke cases exercised 9 examples; results are in the terminal record / report. Neither suite is comprehensive clinical validation.

## System and risk

- **FACT:** Four distinct decision paths exist: Python H1 rules/model, active TypeScript H1 rules, legacy TypeScript general engine, and Python API model service. End-to-end output parity is unverified.
- **FACT:** Python rules-only check recognized unresponsive (L1 + altered sensorium), convulsions (L1 + seizure), severe bleeding (L2 + bleeding flag), Hinglish breathing distress (L2), pregnancy warning signs (L2), and blank/unusable input (ABSTAIN). The corresponding API-powered final output is untested because model deserialization fails.
- **FACT:** Current Python and active H1 TS vital cleaners accept SBP 20–260; the earlier “Python drops <50” report is stale. The legacy TS cleaner is different. `decision.py` applies the Section 7 abstain condition; the earlier claim that it ignores it is stale.
- **FACT:** `FULL_CODE/web/src/components/views/H1ReplayPanel.tsx` is not wired into the active triage page. It splits red flags using `;`; earlier assertion that it uses `|` for flags was stale. Condition/medication parsing still has a different delimiter assumption.
- **FACT:** Live site, database, browser, API deployment and deployed/repository parity were not tested: browser unavailable and URL DNS resolution failed. No authenticated/destructive live operations were performed.
- **FACT:** Current source secret scan passes. Redacted history scan found two Google-key-shaped historical values; their status/restrictions are unverified. `.env.local` was not opened. No secret values are included here.

## Judgments (not measurements)

- **OPINION:** Current repository is a functional staff-workflow prototype plus an incomplete competition submission. It is not competition-ready while the declared model runtime cannot load and demo and submission paths differ.
- **OPINION:** Do not claim model improvement from the M1 saved score as evidence about the current model-backed pipeline. First repair reproducible inference, then compare it with the official baseline on the fixed date split.
- **ASSUMPTION:** Rank estimates and judging scores in [AUDIT_REPORT.md](AUDIT_REPORT.md) are conditional estimates because other teams and the judges' actual evaluation are unknown.
