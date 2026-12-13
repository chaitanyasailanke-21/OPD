"""Run the official root-level H1 evaluator from the FULL_CODE directory."""
from __future__ import annotations

import runpy
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
runpy.run_path(str(ROOT / "evaluate.py"), run_name="__main__")
