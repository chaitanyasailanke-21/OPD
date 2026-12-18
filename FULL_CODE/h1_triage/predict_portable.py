"""Inference using the portable, non-pickle H1 artifact directory."""
from __future__ import annotations

import argparse
from pathlib import Path

import pandas as pd

from FULL_CODE.h1_triage import decision as D
from FULL_CODE.h1_triage.models.ml_model import build_feature_dataframe
from FULL_CODE.h1_triage.honest_eval import artifacts_for
from FULL_CODE.h1_triage.portable_model import load_bundle
from FULL_CODE.h1_triage.utils.department_features import build_department_feature_row
from FULL_CODE.h1_triage.utils.red_flag_text import apply_red_flag_policies


ROOT = Path(__file__).resolve().parents[2]
DEFAULT_MODEL_DIR = ROOT / "FULL_CODE" / "h1_triage" / "models" / "portable"


def predict_frame(frame: pd.DataFrame, model_dir: str | Path = DEFAULT_MODEL_DIR) -> pd.DataFrame:
    bundle = load_bundle(model_dir)
    arts = artifacts_for(frame)
    flags = apply_red_flag_policies(frame, bundle)
    X = build_feature_dataframe(frame)
    level_probabilities = bundle["level_model"].estimator.predict_proba(X)
    calibrated = bundle["calib"].transform(level_probabilities)
    floors = [int(art["rd_level"]) if art["rd_level"] in (1, 2, 3) else None for art in arts]
    forced = [bool(art["rd_abstain"]) for art in arts]
    actions = D.choose_actions(calibrated, bundle["p_assess"], floors, forced,
                               bundle.get("max_abstain_rate"))
    Xdept = pd.DataFrame([build_department_feature_row(row.to_dict())
                          for _, row in frame.iterrows()]).fillna(-1.0)
    dept_estimator = bundle["dept_model"].estimator
    dept_probabilities = dept_estimator.predict_proba(Xdept)
    dept_classes = list(dept_estimator.classes_)
    rows = []
    for index, (_, source) in enumerate(frame.iterrows()):
        art = dict(arts[index])
        action = int(actions[index])
        department = art["rd_dept"] or ""
        if action != 0:
            dept_index = int(dept_probabilities[index].argmax())
            top_department = str(dept_classes[dept_index])
            top_probability = float(dept_probabilities[index, dept_index])
            dept_cfg = bundle["dept_cfg"]
            if dept_cfg.get("mode") == "model" or (
                dept_cfg.get("mode") == "hybrid" and top_probability >= dept_cfg.get("tau", 0.3)
            ):
                department = top_department
            else:
                department = department or top_department
            if art["rd_level"] in (1, 2):
                department = "Emergency/Casualty"
        else:
            department = ""
        confidence = 0.30 if action == 0 else float(calibrated[index, action - 1])
        rows.append({
            "visit_id": str(source["visit_id"]),
            "triage_level": D.ABSTAIN if action == 0 else str(action),
            "department": department,
            "red_flags": ";".join(sorted(set(flags[index]))),
            "confidence": round(max(0.0, min(1.0, confidence)), 3),
        })
    return pd.DataFrame(rows, columns=["visit_id", "triage_level", "department", "red_flags", "confidence"])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", default=str(ROOT / "data" / "intake_test.csv"))
    parser.add_argument("--model-dir", default=str(DEFAULT_MODEL_DIR))
    parser.add_argument("--out", default=str(ROOT / "submission_candidate" / "H1_predictions_candidate.csv"))
    args = parser.parse_args()
    output_path = Path(args.out).resolve()
    protected_submission = (ROOT / "submission").resolve()
    if output_path == protected_submission or protected_submission in output_path.parents:
        raise SystemExit("Refusing to write predictions under protected submission/.")
    frame = pd.read_csv(args.input, encoding="utf-8")
    result = predict_frame(frame, args.model_dir)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    result.to_csv(output_path, index=False, encoding="utf-8")
    print(f"[portable-predict] wrote {len(result)} candidate rows -> {output_path}")


if __name__ == "__main__":
    main()
