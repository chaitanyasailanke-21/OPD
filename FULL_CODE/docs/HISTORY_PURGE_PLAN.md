# Git history purge plan (not executed)

This checkout keeps history intact. The currently tracked path flagged by the credential/data scan is `FULL_CODE/web/.env.example`; item 2 untracks it while preserving the local file. The current working-tree secret scan must be rerun after relocation. A redacted history scan found key-shaped strings at `firebase-applet-config.json` and `.rename-backup/firebase-applet-config.json`; values are deliberately not shown. History inventory found the following historical data/model paths:

- `FULL_CODE/h1_triage/models/h1_bundle.pkl`
- `H1_OPD_Triage_Assistant/data/arrival_log.csv`
- `H1_OPD_Triage_Assistant/data/departments.csv`
- `H1_OPD_Triage_Assistant/data/intake_test.csv`
- `H1_OPD_Triage_Assistant/data/intake_train.csv`
- `H1_OPD_Triage_Assistant/data/red_flag_codes.csv`
- `H1_OPD_Triage_Assistant/data/train_labels.csv`

The history scanner also reports historical `.env*` filenames, which are omitted here because the scan intentionally skips their contents. Review and rotate any credentials separately before purging.

## Exact purge commands (run only after backing up and approving history rewrite)

Install `git-filter-repo`, make a verified backup, then from the repository root run:

```powershell
git filter-repo --path firebase-applet-config.json --path .rename-backup/firebase-applet-config.json --path FULL_CODE/h1_triage/models/h1_bundle.pkl --path H1_OPD_Triage_Assistant/data/arrival_log.csv --path H1_OPD_Triage_Assistant/data/departments.csv --path H1_OPD_Triage_Assistant/data/intake_test.csv --path H1_OPD_Triage_Assistant/data/intake_train.csv --path H1_OPD_Triage_Assistant/data/red_flag_codes.csv --path H1_OPD_Triage_Assistant/data/train_labels.csv --invert-paths --force
```

Then rerun the redacted history secret scan and history inventory, inspect rewritten refs, coordinate the force-push with collaborators, and rotate any exposed credentials. This plan does not authorize or perform a history rewrite.

Historical environment-template paths reported by filename-only inventory (the history secret scanner skipped their contents):

- `.env.example`
- `.env.local.example`
- `.rename-backup/backend/.env.example`
- `FULL_CODE/web/.env.example`
- `FULL_CODE/web/.env.local.example`
- `backend/.env.example`

Add these exact `--path` arguments to the purge command above if the review confirms they should also be removed from history. The tracked `FULL_CODE/web/.env.example` has already been untracked in the current tree.
