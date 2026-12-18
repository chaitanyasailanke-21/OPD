#!/usr/bin/env python3
"""List historical blob names/sizes only; never emits or inspects secret values."""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
objects = subprocess.check_output(["git", "-C", str(ROOT), "rev-list", "--objects", "--all"], text=True, errors="replace")
proc = subprocess.run(
    ["git", "-C", str(ROOT), "cat-file", "--batch-check=%(objecttype) %(objectname) %(objectsize) %(rest)"],
    input=objects, capture_output=True, text=True, errors="replace", check=False,
)
if proc.returncode:
    raise SystemExit(proc.returncode)
blobs = []
for line in proc.stdout.splitlines():
    bits = line.rstrip("\n").split(" ", 3)
    if len(bits) >= 3 and bits[0] == "blob":
        try:
            size = int(bits[2])
        except ValueError:
            continue
        path = bits[3] if len(bits) > 3 else "(path unavailable)"
        blobs.append((size, path))
result = {
    "blob_count": len(blobs),
    "largest_blobs": [{"bytes": size, "path": path} for size, path in sorted(blobs, reverse=True)[:30]],
    "large_historical_paths": [{"bytes": size, "path": path} for size, path in sorted(blobs, reverse=True) if size >= 10 * 1024 * 1024],
    "historical_dataset_or_model_paths": sorted({path for _, path in blobs if path.startswith("data/") or ("/H1_OPD_Triage_Assistant/data/" in "/" + path and path.lower().endswith((".csv", ".parquet", ".feather"))) or path.lower().endswith((".pkl", ".joblib", ".onnx"))}),
    "env_paths_in_history": sorted({path for _, path in blobs if Path(path).name.lower().startswith(".env")}),
    "secret_values_scanned": False,
}
print(json.dumps(result))
