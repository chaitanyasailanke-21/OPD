"""Export the deterministic Python text patterns for the web rules adapter.

This reads the Python feature list and shared special-pattern JSON only; it
does not load data or alter the Python triage pipeline.
"""
import json
import sys
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
python_root = repo / "h1_triage"
sys.path.insert(0, str(python_root))
from utils.text_features import FEATURES, SHARED_RED_FLAG_LEXICON  # noqa: E402
from utils.red_flags import ALL_RF_CODES  # noqa: E402

target = Path(__file__).resolve().parents[1] / "src" / "triage" / "intake-lexicon.json"
payload = {
    "version": 1,
    "features": [{"name": name, "patterns": patterns} for name, patterns in FEATURES],
    "redFlagCodes": ALL_RF_CODES,
    "special": SHARED_RED_FLAG_LEXICON,
}
target.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Exported {len(FEATURES)} feature pattern groups and {len(ALL_RF_CODES)} red-flag codes to {target}")
