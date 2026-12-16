# CODEX MASTER RUN (low-context, resumable)

Save this file as docs/CODEX_MASTER_RUN.md. Obey it exactly.

## Rules (short)
1. Never open, print or commit .env or .env.local or any key or password.
2. Never claim PASS for anything needing a browser, phone, Vercel, live Supabase or Lighthouse. Write UNVERIFIED and say what I must click.
3. Do NOT run any model training or long job. Do NOT retrain. Do NOT regenerate submission/H1_predictions.csv. Do NOT touch data/*.
4. Do NOT add features. Do NOT delete files unless a step says so. Hide anything broken instead of fixing it twice.
5. After EVERY step: run lint, tests, build (build only if it does not read .env.local; otherwise skip and say so), then `git add -A` and `git commit -m "<step name>"`. If git is read-only, print the commands for me.
6. After EVERY step: append one line to docs/PROGRESS.md: `STEP n | PASS/FAIL/UNVERIFIED | what changed`.
7. At start: read docs/PROGRESS.md if it exists and continue from the first step not marked done.
8. If your remaining context is low, finish the current step, commit, write PROGRESS.md and print `NEXT STEP: n`. Then stop.
9. Keep replies short: one table per step, no long explanations.

## Facts (do not re-derive)
- Python tests: 13 pass. Web tests: 126 pass. Secret scan passes.
- The SBP range fix (20 to 260) and the S1 to S7 fixes are done.
- ML work to M7 is done. M8 to M14 are SKIPPED. Do not start them.
- Recall must always be shown two ways: counting ABSTAIN, and explicit Level 1 or 2 only. Take numbers only from reports/RESULTS_TABLE.md or reports/validation.json, never invent any.

## Steps (in order)
STEP 1. Web check and smallest fixes. Verify and fix only what fails:
 a. /staff/triage uses only the Section 8 engine; no old engine, old model.json or label filter remains.
 b. Rules page has a working "Run self-test" button including the SBP 40 case.
 c. Metrics page shows both recall numbers from validation.json, plus the workload line and a Limits box.
 d. Replay panel is mounted in the router and sidebar; red flags split on ";" not "|".
 e. Quick Triage opens with Ctrl+Q and Alt+Q, and a header button.
 f. Decision-support wording: "Decision support only. A clinician decides." beside every result; ABSTAIN reads "Cannot assess. Send to nurse now."

STEP 2. Hide the risky features. If the driver link, pre-arrival form, or ambulance map card is not verified working, remove it from the menu and the demo, and list it in docs/KNOWN_LIMITS.md.

STEP 3. Numbers consistency. Make README, docs/H1_RESULTS.md, FULL_CODE/web/public/validation.json and docs/SLIDE_NUMBERS.md show identical numbers copied from reports/. Add an honest Limits section: synthetic data, simplified primer, ABSTAIN share, over-triage, small subgroups, not for clinical use.

STEP 4. Demo cases. Run the 8 demo cases through the web engine and write the REAL outputs to docs/DEMO_CASES.md:
 A heart attack (58 y man, "chhati noppi, ghabrahat", sweating, pulse 128, SpO2 91, SBP 94)
 B messy vitals (adult, "bukhar", BP 0, temp 96)
 C pregnancy (28 y, severe headache, blurred vision, BP 164/112)
 D infant (6 months, fever 38.9, feeding poorly)
 E snake bite ("saanp ne kaata")
 F atypical (62 y diabetic, "gas, pet mein jalan", sweating)
 G mild (24 y, "zukaam, halka bukhar", normal vitals)
 H cannot assess (blank complaint, one vital)
Do not change the engine to make a case look better. Flag any odd result.

STEP 5. Deploy files. Valid vercel.json with SPA rewrite; .env.example with empty values; validation.json, replay JSON, operating curve and fairness JSON present in FULL_CODE/web/public; lock file consistent. Print the exact Vercel settings: Root Directory FULL_CODE/web, preset Vite, install `npm ci`, build `npm run build`, output `dist`, env vars VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (never the service key).

STEP 6. Root README with no secrets: what it is, ethics statement, setup for web and Python, the three commands (train, predict, evaluate) as they exist today, results (both recall numbers), limits, AI tools used. Then write docs/DEMO_CHECKLIST.md (reset, zoom 100 percent, click path, failure drills).

STEP 7. Cleanup proposal ONLY. Print a table of what could be deleted or moved (root node_modules, .venv, H1_OPD_Triage_Assistant/, __pycache__, AGENTS.md, .kiro/, .agents/, .vscode/, stray files, FULL_CODE/web/docs/PROMPTS.md) with size and safety. Delete nothing. Also write scripts/make_zip.ps1 that builds the zip from a fresh git clone excluding .git, node_modules, dist, data, models, .venv and every .env*, with a --dry-run that only lists contents. Do not run the zip.

STEP 8. Final report. One table of all steps with PASS/FAIL/UNVERIFIED, then a numbered list "WHAT I MUST DO MYSELF": run npm run dev and click through the demo path; deploy on Vercel and run the after-deploy checks; test the bed board in two windows; run the git history cleanup if I approve; rename the zip with the team ID.
