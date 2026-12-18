"""Authenticated nurse demo endpoint backed by the canonical portable engine."""
from __future__ import annotations

import json
import os
from http.server import BaseHTTPRequestHandler
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from FULL_CODE.h1_triage.predict_portable import predict_payload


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
            return self._json(200, predict_payload(payload))
        except (ValueError, TypeError):
            return self._json(400, {"error": "Please check the intake values."})
        except Exception:
            # Do not return patient text, keys, paths, or model internals to clients/logs.
            return self._json(503, {"error": "The canonical triage model is unavailable."})

    def log_message(self, *_args):
        # Request logs can contain sensitive clinical intake; keep them disabled.
        return
