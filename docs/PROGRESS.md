STEP 1 | FAIL | Added SBP 40 self-test, dynamic saved Metrics, Replay route/sidebar and semicolon red-flag parsing, Quick Triage header button, and clinical advisory wording; routed triage still imports the legacy engine/model.json.
STEP 2 | PASS | Hid browser-unverified pre-arrival, driver-link, and ambulance-map demo entry points; documented required browser verification in docs/KNOWN_LIMITS.md.
STEP 3 | PASS | Aligned README, H1 reports, slide numbers, Metrics limits, and web validation.json to the M1 report values.
STEP 4 | PASS | Ran eight synthetic DEMO cases through the current web engine and Section 8 overlay; recorded actual outputs and odd results in docs/DEMO_CASES.md without changing the engine. Lint, tests, and secret scan passed; build skipped because Vite reads .env.local.
