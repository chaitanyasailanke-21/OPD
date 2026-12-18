"""Authenticated nurse demo endpoint backed by the canonical portable engine."""
from __future__ import annotations

import json
import os
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def _load_predict_payload():
    """Find the shared H1 package when Vercel builds from FULL_CODE/web."""
    source_file = Path(__file__).resolve()
    candidates = [Path.cwd(), *source_file.parents]
    for candidate in candidates:
        # The web app is deployed from a nested monorepo root; the H1 package
        # remains shared at FULL_CODE/h1_triage and is included by vercel.json.
        if (candidate / "FULL_CODE" / "h1_triage" / "predict_portable.py").is_file():
            if str(candidate) not in sys.path:
                sys.path.insert(0, str(candidate))
            break
        if candidate.name == "FULL_CODE" and (candidate / "h1_triage" / "predict_portable.py").is_file():
            package_parent = str(candidate.parent)
            if package_parent not in sys.path:
                sys.path.insert(0, package_parent)
            break
    from FULL_CODE.h1_triage.predict_portable import predict_payload
    return predict_payload


def _authorized(headers):
    url = os.environ.get("VITE_SUPABASE_URL", "").rstrip("/")
    anon_key = os.environ.get("VITE_SUPABASE_ANON_KEY", "")
    auth = headers.get("authorization", "")
    if not url or not anon_key or not auth.lower().startswith("bearer "):
        return False
    request = Request(url + "/auth/v1/user", headers={"apikey": anon_key, "Authorization": auth})
    try:
        with urlopen(request, timeout=5) as response:
            user = json.loads(response.read())
        role = str(user.get("app_metadata", {}).get("role", "")).lower()
        return role in ("nurse", "admin")
    except (HTTPError, URLError, TimeoutError, ValueError):
        return False


class handler(BaseHTTPRequestHandler):
    def _json(self, status, body):
        encoded = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def do_POST(self):
        if not _authorized(self.headers):
            return self._json(401, {"error": "Staff session required."})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 16000:
                return self._json(413, {"error": "Invalid intake size."})
            payload = json.loads(self.rfile.read(length))
            if not isinstance(payload, dict):
                return self._json(400, {"error": "Invalid intake."})
            model_dir = Path(__file__).resolve().parent / "portable_model"
            return self._json(200, _load_predict_payload()(payload, model_dir=model_dir))
        except (ValueError, TypeError):
            return self._json(400, {"error": "Please check the intake values."})
        except Exception:
            # Do not return patient text, keys, paths, or model internals to clients/logs.
            return self._json(503, {"error": "The canonical triage model is unavailable."})

    def log_message(self, *_args):
        # Request logs can contain sensitive clinical intake; keep them disabled.
        return
