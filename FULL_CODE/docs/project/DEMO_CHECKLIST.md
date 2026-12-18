# Demo checklist

All names and example visits shown in the demo must be synthetic and marked **DEMO**. Never enter real patient information. This is advisory software, not a clinical service; a clinician makes every decision.

## Before presenting

1. Start from a clean browser session, sign in with the owner-provisioned demo staff account, and confirm no real patient data is loaded.
2. Set browser zoom to **100%** and use a desktop viewport wide enough to show the staff navigation and content together.
3. Do not show a deployment, Supabase connection, notification, or realtime behavior as verified unless you have just checked it in that environment.
4. Keep [`DEMO_CASES.md`](DEMO_CASES.md) open as the record of the current web engine's observed outputs and known mismatches.

## Suggested click path

1. Open **Staff login** and sign in.
2. Open **Rules** and run the Section 8 self-test. Point out the SBP 40 sample and distinguish rule self-test output from clinical validation.
3. Open **H1 Replay** and select a synthetic test visit to compare the saved Python prediction with the web result.
4. Open **Metrics** and show both emergency-recall definitions, the workload, score components, and limits from the saved validation report.
5. Open **Queue**, **Bed Board**, **Patients**, and **Logs** only to show synthetic demo records. Do not claim realtime, competing-bed safety, or staff audit behavior without a live check.
6. Return to **Triage** and show the keyboard shortcut or header action for Quick Triage only if it opens in the current browser session. Label every entered case DEMO.

## Failure drills

- Use only the synthetic inputs documented in `DEMO_CASES.md`; compare actual output with that report and call out mismatches instead of explaining them away.
- Show the BP 0 and Fahrenheit 96 warnings, and the single-vital blank-complaint abstention case.
- If the UI crashes, shows a result inconsistent with the Section 8 floor, or fails to display the clinician advisory, stop the clinical-flow demonstration and show the recorded limitations instead.
- Do not demonstrate pre-arrival, driver location, ambulance maps, or live arrival tracking in this build; those entry points are hidden pending verification.
- If login, database, queue, or bed data fails, do not retry against real data. Stop and use screenshots or the documented synthetic outputs.

## Close

State that the H1 validation uses a synthetic holdout and does not establish clinical safety. The current UI still has legacy triage-engine dependencies and odd outputs documented in `DEMO_CASES.md`; it must not be used for patient care.
