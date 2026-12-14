"""Command-line wrapper for the bundled official H1 evaluator."""
from __future__ import annotations

import runpy
from pathlib import Path

runpy.run_path(str(Path(__file__).with_name("official_evaluate.py")), run_name="__main__")
