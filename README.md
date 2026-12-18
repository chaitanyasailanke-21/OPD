# Chandrapuri Hospital Triage Project

## What it does

This project helps hospital staff record arrivals and organise triage, queues, beds and ambulance information. It gives suggestions to staff. A clinician makes the final decision.

## How to run it

### Website

```powershell
cd FULL_CODE/web
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Add your own Supabase URL and anon key to `.env.local`. Map routes need a Google Maps API key, and optional symptom tags need a Gemini API key. Keep private keys out of browser variables and Git. Setup details are in `FULL_CODE/web/docs/SUPABASE_SETUP.md`.

### Python triage pipeline

Put the approved synthetic data files in the repository's `data/` folder. Then run:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r FULL_CODE/h1_triage/requirements.txt
cd FULL_CODE
python -m h1_triage.honest_eval
```

This command can replace the submission predictions. Run it only when you intend to regenerate them. Do not put data files or passwords in Git.

## Tests

From `FULL_CODE/web`, run:

```powershell
npm run lint
npm test
npm run build
```

Python tests can be run with `python -m pytest FULL_CODE/h1_triage/tests` after installing pytest.

## How it is built

The website uses React, TypeScript and Vite. Staff triage calls the uploaded Python models through a Vercel API; the Section 8 rules remain as an escalation safety floor. Supabase handles staff sign-in and hospital records. The website and Python pipeline are kept in `FULL_CODE/web` and `FULL_CODE/h1_triage`.

## AI tools and APIs

Codex, Kilo AI, Kiro and Claude assisted with coding or review. The optional symptom-tag feature uses Google's Gemini API. Supabase stores app data; Google Maps services can provide route estimates. AI suggestions do not replace a clinician.

## Code and credits

The project uses open-source packages listed in `FULL_CODE/web/package.json` and `package-lock.json`; each package has its own licence. The hackathon data and triage rules come from the supplied data pack. More credits are listed in `FULL_CODE/web/docs/ATTRIBUTIONS.md`.

Only code written for this hackathon, properly licensed open-source code and disclosed AI assistance are allowed. Code from an earlier project, another hackathon or another team is not allowed. The team still needs to check the source and licence of all starter material and the previously supplied ambulance tracker before claiming that every file meets this rule.

## Limits

This is a prototype using synthetic data. It has not had an independent clinical or security audit and must not be used to make real care decisions. Some features need external services and have not been verified live. Do not enter real patient information. Call 108 or 112 first in a life-threatening emergency.
