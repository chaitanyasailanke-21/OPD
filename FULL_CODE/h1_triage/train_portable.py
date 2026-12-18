"""Train the H1 pipeline and write portable model artifacts and a candidate CSV."""
from __future__ import annotations

import argparse
import os
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]


def _safe_output(path: Path, protected_dir: Path, label: str) -> Path:
    resolved = path.resolve()
    protected = protected_dir.resolve()
    if resolved == protected or protected in resolved.parents:
        raise SystemExit(f"Refusing {label} inside protected {protected.name}/.")
    return resolved


def _within(path: Path, parent: Path) -> bool:
    resolved, root = path.resolve(), parent.resolve()
    return resolved == root or root in resolved.parents


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=ROOT / "data")
    parser.add_argument("--model-dir", type=Path, default=ROOT / "FULL_CODE" / "h1_triage" / "models" / "portable")
    parser.add_argument("--candidate-out", type=Path, default=ROOT / "submission_candidate" / "H1_predictions_candidate.csv")
    args = parser.parse_args()
    model_dir = _safe_output(args.model_dir, ROOT / "submission", "model artifacts")
    candidate_out = _safe_output(args.candidate_out, ROOT / "submission", "candidate predictions")
    if not _within(candidate_out, ROOT / "submission_candidate"):
        raise SystemExit("Candidate predictions must be written under submission_candidate/.")
    if _within(model_dir, ROOT / "data"):
        raise SystemExit("Model artifacts cannot be written under protected data/.")
    required_inputs = ("intake_train.csv", "train_labels.csv", "intake_test.csv")
    missing = [name for name in required_inputs if not (args.data_dir / name).is_file()]
    if missing:
        raise SystemExit(f"Missing required organizer inputs under --data-dir: {', '.join(missing)}")
    os.environ["H1_DATA_DIR"] = str(args.data_dir.resolve())
    os.environ["H1_MODEL_DIR"] = str(model_dir)
    os.environ["H1_CANDIDATE_OUT"] = str(candidate_out)
    from FULL_CODE.h1_triage.honest_eval import main as train_pipeline
    train_pipeline()


if __name__ == "__main__":
    main()
