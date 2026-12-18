# Phase 1 — Read-only inventory

**FACT:** Inventory written on 2026-12-18. Branch: `codex/compliance-fixes`. HEAD: `756b8f3`. No source, data, official evaluator, or submission file was changed in Phases 1–7. This file is an audit artifact.

## Git state

**MEASUREMENT:** `git ls-files` reports 279 tracked paths. `git ls-tree --name-only HEAD` top level:

```text
.agents
.gitignore
.kiro
.vscode
AGENTS.md
FULL_CODE
README.md
docs
reports
scripts
src
submission
```

**FACT:** The permitted final submission top level (README.md, submission/, FULL_CODE/, .gitignore, optional LICENSE) does not match this repository tree; additional tracked roots include `.agents`, `.kiro`, `.vscode`, `AGENTS.md`, `docs`, `reports`, `scripts`, and `src`.

**FACT:** Starting branch was `main`; requested branch `codex/compliance-fixes` was created without discarding the existing working tree. Branch creation initially failed because `.git` was read-only in the restricted sandbox, then succeeded with the user-authorized elevated Git operation.

**FACT:** Existing worktree changes at inventory time:

```text
M FULL_CODE/h1_triage/README.md
 M FULL_CODE/h1_triage/export_rules_parity.py
 M FULL_CODE/h1_triage/honest_eval.py
 M FULL_CODE/h1_triage/models/__init__.py
 M FULL_CODE/h1_triage/models/rules_engine.py
 M FULL_CODE/h1_triage/predict.py
 M FULL_CODE/h1_triage/tests/test_red_flags.py
 M FULL_CODE/h1_triage/utils/text_features.py
 M FULL_CODE/web/api/symptom-tags.test.ts
 M FULL_CODE/web/api/symptom-tags.ts
 M FULL_CODE/web/scripts/secret_scan.mjs
 M FULL_CODE/web/src/components/common/AmbulanceMiniMapCard.tsx
 M FULL_CODE/web/src/components/views/ArrivingPanel.tsx
 M FULL_CODE/web/src/components/views/H1ReplayPanel.tsx
 M FULL_CODE/web/src/components/views/QuickTriageDialog.tsx
 M FULL_CODE/web/src/components/views/TriagePage.tsx
 M FULL_CODE/web/src/context/HospitalContext.tsx
 M FULL_CODE/web/src/index.css
 M FULL_CODE/web/src/pages/AmbulancesPage.tsx
 M FULL_CODE/web/src/services/triageApi.ts
 M FULL_CODE/web/src/test-data/parity.json
 M FULL_CODE/web/src/triage/intake-lexicon.json
 M FULL_CODE/web/src/triage/intake.test.ts
 M FULL_CODE/web/src/triage/intake.ts
 M FULL_CODE/web/src/triage/section8.ts
 M FULL_CODE/web/vercel.json
 M README.md
 M src/test-data/parity.json
?? .kilo/
?? FULL_CODE/h1_triage/tools/
?? FULL_CODE/web/.python-version
?? FULL_CODE/web/api/triage.py
?? FULL_CODE/web/model_artifacts/
?? FULL_CODE/web/requirements.txt
?? FULL_CODE/web/src/data/symptom-tags.json
?? FULL_CODE/web/src/services/symptomTagCatalog.ts
?? FULL_CODE/web/src/triage/advancedModel.ts
?? FULL_CODE/web/src/triage/useAdvancedTriage.ts
?? "and triage adapter\357\200\242"
?? audit/
?? clone-skills.ps1
?? docs/PROJECT_WORK_AUDIT.docx
```

**FACT:** Recent commits:

```text
756b8f3 feat: improve triage intake and traffic routing
65d0745 chore: remove demo records from staff workflows
6177826 fix: restore Supabase workflow RPCs
fa0fbde fix: register pre-arrival visits from queue
813e0b4 fix: improve triage intake and hospital workflows
```

**FACT:** `git count-objects -vH`:

```text
count: 946
size: 18.32 MiB
in-pack: 4250
packs: 6
size-pack: 154.35 MiB
prune-packable: 631
garbage: 0
size-garbage: 0 bytes
```

## Workspace size

**MEASUREMENT:** Recursive apparent file-byte sums from the workspace (not allocated disk blocks); `.git` is excluded from the table and measured separately at 181,202,646 bytes (172.81 MiB). OneDrive-backed folders expose the Windows `ReparsePoint` attribute, so these are logical file sizes, not verified physical disk usage.

| Top-level path | bytes | MiB |
|---|---:|---:|
| `.agents` | 15,307 | 0.01 MiB |
| `.env.local` | 510 | 0.00 MiB |
| `.gitignore` | 1,004 | 0.00 MiB |
| `.kilo` | 1,271,372,029 | 1212.47 MiB |
| `.kiro` | 479,350 | 0.46 MiB |
| `.pytest_cache` | 2,297 | 0.00 MiB |
| `.venv` | 343,665,768 | 327.75 MiB |
| `.venv-1` | 513,224,021 | 489.45 MiB |
| `.vscode` | 498 | 0.00 MiB |
| `__pycache__` | 44,978 | 0.04 MiB |
| `AGENTS.md` | 7,247 | 0.01 MiB |
| `and triage adapter` | 1,636 | 0.00 MiB |
| `clone-skills.ps1` | 1,858 | 0.00 MiB |
| `data` | 7,539,300 | 7.19 MiB |
| `docs` | 232,463 | 0.22 MiB |
| `FULL_CODE` | 246,304,446 | 234.89 MiB |
| `H1_OPD_Triage_Assistant` | 7,907,112 | 7.54 MiB |
| `kilo.json` | 65 | 0.00 MiB |
| `node_modules` | 376,525,563 | 359.08 MiB |
| `README.md` | 2,823 | 0.00 MiB |
| `reports` | 444,804 | 0.42 MiB |
| `score.json` | 1,593 | 0.00 MiB |
| `scripts` | 197,266 | 0.19 MiB |
| `src` | 797,509 | 0.76 MiB |
| `submission` | 662,455 | 0.63 MiB |

**MEASUREMENT:** Listed non-Git root contents total 2,769,424,655 bytes (2.58 GiB); including `.git`, 2,950,627,301 bytes (2.75 GiB). This materially differs from the earlier 1.37 GiB estimate. `.kilo/` alone measures 1,271,372,029 apparent bytes (1.18 GiB), not the earlier 201.68 MiB estimate; it contains a `skills/` reparse-point directory. Contents are unclassified and must not be deleted.

**MEASUREMENT:** Other relevant directory sizes: `data/` 7,539,300 bytes; `submission/` 662,455 bytes; `FULL_CODE/` 246,304,446 bytes; `FULL_CODE/web/model_artifacts/` 24.47 MiB; extracted organizer pack 7,907,112 bytes; root `node_modules/` 376,525,563 bytes; `.venv/` 343,665,768 bytes; `.venv-1/` 513,224,021 bytes. `FULL_CODE/web/node_modules/` is a second, distinct directory.

## Runtime and dependency entry points

**MEASUREMENT:** Default Python is 3.13.17; `.venv/` has scikit-learn 1.10.0; `.venv-1/` has Python 3.14.0 and scikit-learn 1.10.0. The web model requirements pin scikit-learn 1.6.1, NumPy 2.2.6, pandas 2.2.3, joblib 1.4.2; `.python-version` says 3.12. Project-training requirements are unpinned lower bounds (`numpy>=1.24`, `pandas>=2.0`, `scikit-learn>=1.3`, `lightgbm>=4.0`). Web scripts are in `FULL_CODE/web/package.json`; its lockfile is `FULL_CODE/web/package-lock.json`.

**FACT:** Competition entry points are `FULL_CODE/h1_triage/honest_eval.py` (retrain/evaluate and writes submission outputs) and `FULL_CODE/h1_triage/predict.py` (writes to submission by default; current code imports the web API model path). API artifact loading is `FULL_CODE/web/api/triage.py::_load_models`. The React app is served from `FULL_CODE/web` by Vite; active triage route component is `FULL_CODE/web/src/components/views/TriagePage.tsx`, which calls `triageRaw` plus `useAdvancedTriage`.

## Architecture / dependency tracing

**FACT:** At least four triage paths exist: Python rules/model/evaluator under `FULL_CODE/h1_triage`; TypeScript H1 rules under `FULL_CODE/web/src/triage`; a legacy/general engine under `FULL_CODE/web/src/engine`; and Python serverless inference under `FULL_CODE/web/api/triage.py`. Their parity was not verified end to end.

**FACT:** `H1ReplayPanel.tsx` is not imported by the active triage page; only its own test imports it. No page or asset was deleted.

**FACT:** The active triage page renders fired Section 8 rule IDs. `MetricsPage.tsx` renders strict and ABSTAIN-inclusive emergency recall, but reads `/validation.json`; the checked-in public JSON reflects the older 0.550157 run.

**FACT:** Network call sites include Supabase auth/database, Google Routes API (`FULL_CODE/web/api/route-estimate.ts`), Google Gemini symptom-tag extraction (`FULL_CODE/web/api/symptom-tags.ts` sends complaint text), and OpenStreetMap tiles. No complaint redaction/opt-in step was found in the source path. Live use was not tested.

**FACT:** The supplied `FULL_CODE/web/scripts/secret_scan.mjs` passed on tracked files/build output. `.env.local` exists (510 bytes) and was not opened. No secret values were printed. A redacted history scan found a Google-key-shaped value in historical `firebase-applet-config.json`; it is unclassified until key restrictions are verified. `gitleaks` was unavailable, so the credential audit is incomplete.

**FACT:** Organizer-pack `evaluate.py` SHA-256 matches `FULL_CODE/h1_triage/official_evaluate.py`. Official baseline and project baseline are distinct files; both were scored on the same date split in Phase 5.

## History / prohibited tracked content

**MEASUREMENT:** Git history inventory found 956 unique historical blob paths. Largest blob: `FULL_CODE/h1_triage/models/h1_bundle.pkl`, 59,777,849 bytes (~57.0 MiB). Other large historical blobs include synthetic replay/arrival JSON and organizer-pack CSVs. The model bundle is absent from this checkout.

**FACT:** Historical `.env` path inventory found example templates only. Six environment-example blobs were skipped without reading values. No `.env*` values were read.

## Data inventory

**FACT:** [`data_profile.md`](data_profile.md) records rows, dtypes, missingness, invalid-value counts, label distributions, and joins. Data are synthetic; train and labels IDs match 21,455/21,455; train/test ID overlap is zero; arrival log covers all 30,327 intake IDs.

## Verification state

**FACT:** Organizer ZIP and extracted starter pack are the same 11 files. Root submission has 8,872 rows and is tracked. No data or submission files were modified. Local browser access was unavailable; public URL DNS resolution failed; model runtime verification is reported separately.
