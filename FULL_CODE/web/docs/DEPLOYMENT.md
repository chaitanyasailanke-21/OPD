# Local-only run mode

The staff app is intended to run on one Windows computer. Follow the setup in the root `README.md` and run `run-local.ps1`. The local API listens on `127.0.0.1:8000`, Vite serves the UI at `127.0.0.1:3000`, and SQLite is stored in the current user's Local AppData folder.

The local service does not expose records to other devices on the network. Driver links and live location therefore work only where the local app can be reached; phone access is not enabled by this loopback setup.
