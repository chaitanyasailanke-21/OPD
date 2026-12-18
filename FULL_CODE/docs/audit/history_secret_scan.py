#!/usr/bin/env python3
"""Redacted Git-history credential-pattern scan; skips every .env* blob."""
from __future__ import annotations

import base64
import io
import json
import re
import subprocess
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
listing = subprocess.check_output(["git", "-C", str(ROOT), "rev-list", "--objects", "--all"], text=True, errors="replace")
metadata = subprocess.run(
    ["git", "-C", str(ROOT), "cat-file", "--batch-check=%(objecttype) %(objectname) %(objectsize) %(rest)"],
    input=listing, capture_output=True, text=True, errors="replace", check=True,
)
paths_by_oid: dict[str, set[str]] = defaultdict(set)
for line in metadata.stdout.splitlines():
    parts = line.split(" ", 3)
    if len(parts) >= 3 and parts[0] == "blob":
        paths_by_oid[parts[1]].add(parts[3] if len(parts) > 3 else "(path unavailable)")
safe_oids = [oid for oid, paths in paths_by_oid.items() if not all(Path(p).name.lower().startswith(".env") for p in paths)]
rules = {
    "long-jwt-looking-string": re.compile(rb"\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b"),
    "openai-key-like": re.compile(rb"\bsk-[A-Za-z0-9_-]{20,}"),
    "google-key-like": re.compile(rb"\bAIza[A-Za-z0-9_-]{30,}"),
    "service-role-assignment": re.compile(rb"SUPABASE_SERVICE_ROLE_KEY\s*=\s*[^\s,;\"']{20,}", re.I),
}
findings: set[tuple[str, str]] = set()
for start in range(0, len(safe_oids), 40):
    oids = safe_oids[start:start + 40]
    result = subprocess.run(["git", "-C", str(ROOT), "cat-file", "--batch"], input=("\n".join(oids) + "\n").encode(), capture_output=True, check=True)
    stream = io.BytesIO(result.stdout)
    for oid in oids:
        header = stream.readline().decode("ascii", "replace").strip().split()
        if len(header) < 3:
            continue
        size = int(header[2])
        blob = stream.read(size)
        stream.read(1)  # cat-file record separator
        if header[1] != "blob":
            continue
        if b"\x00" in blob:
            continue
        paths = paths_by_oid.get(oid, {"(path unavailable)"})
        for name, pattern in rules.items():
            for match in pattern.finditer(blob):
                token = match.group()
                if name == "long-jwt-looking-string":
                    if len(token) <= 100:
                        continue
                    parts = token.split(b".")
                    try:
                        payload = parts[1] + b"=" * ((4 - len(parts[1]) % 4) % 4)
                        claims = json.loads(base64.urlsafe_b64decode(payload))
                        if claims.get("iss") == "supabase" and claims.get("role") == "anon":
                            continue
                    except Exception:
                        pass
                for path in paths:
                    if not Path(path).name.lower().startswith(".env"):
                        findings.add((path, name))
output = {"history_blobs_scanned": len(safe_oids), "env_blobs_skipped_without_reading": sum(all(Path(p).name.lower().startswith(".env") for p in paths) for paths in paths_by_oid.values()), "findings": [{"path": p, "rule": r} for p, r in sorted(findings)], "values_printed": False}
print(json.dumps(output))
