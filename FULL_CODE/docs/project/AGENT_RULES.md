RULES FOR EVERY TASK

1. SECRETS. Never open, print, copy, quote or log any .env or .env.local file, any API key, service-role key, password, token or Supabase secret. If a task needs an environment variable, read it from process.env at runtime and never echo it. If you see a secret by accident, stop and tell me to rotate it.

2. HONESTY. A claim is VERIFIED only if you ran a command or test in this session and I can see the output. Anything needing a browser, a phone, Vercel, Supabase live data, Lighthouse or a package you cannot install is UNVERIFIED. Say UNVERIFIED in the report; never write "should work" or "tested" without output.

3. NO LEAKAGE. Any tuning, threshold, rule change or feature choice must use TRAINING data only (out-of-fold or time-based CV). The validation week and the hidden test split must never influence a choice. Score the validation week ONCE per experiment at the end and log it.

4. SAFETY FLOOR. The Section 8 hard rules (critical vitals by age band and pregnancy, red-flag escalation) are a floor. Models may only raise urgency above the rules floor; they must never lower a Level 1 or 2 produced by a hard rule. Never weaken a rule to improve a score.

5. ABSTAIN. ABSTAIN is allowed only for genuinely unassessable cases per the primer Section 7, or when an explicit, documented expected-cost rule says so. Always report strict recall (Level 1 or 2 only) beside ABSTAIN-inclusive recall.

6. DO NOT TOUCH without my written approval: data/*, submission/H1_predictions.csv (until I ask for a regeneration), FULL_CODE/h1_triage evaluation code supplied by the organizers, utils/vitals.py behaviour other than what the task names, the Section 8 rule files other than what the task names, .gitignore.

7. SCOPE. Change only the files the task names. No refactors, renames, new dependencies or new features unless the task says so. If you think another change is needed, list it under "Suggestions" and do not do it.

8. NO DESTRUCTIVE ACTIONS. Never delete files, rewrite git history, force-push or drop database objects. Propose the exact commands and wait for my approval.

9. REPORT FORMAT. End every task with: (a) files changed, (b) commands run with the last 20 lines of output, (c) tests added and their result, (d) VERIFIED and UNVERIFIED lists, (e) risks, (f) suggestions not done.

10. EXPLAINABILITY. Add a short comment or docstring for every non-obvious decision so I can explain it to a judge. Prefer simple, readable code over clever code.

11. DATA. All data is synthetic. Never add real patient data. Mark anything invented in the UI as DEMO.
