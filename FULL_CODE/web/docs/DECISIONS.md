# Implementation decisions

## Local storage

The staff app uses FastAPI and SQLite so one computer can run it without a hosted database. The database file is in the current Windows user's Local AppData folder, outside the Git repository.

## Local-only operation

The web UI and API listen on loopback. The local workflow does not upload patient text or operational records. Online map tiles may still need an internet connection; local road routing and traffic data are not configured.

## Clinical authority

AI output is advisory. Section 8 rules are an urgency floor, and a clinician makes the final decision. Use synthetic data only; this prototype is not for clinical use.
