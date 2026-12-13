"""
train.py — Train the H1 triage gradient-boosting model.

Usage (from project root):
    python -m FULL_CODE.h1_triage.train
    # or:
    cd FULL_CODE && python -m h1_triage.train --data-dir ../data

Output:
    FULL_CODE/h1_triage/models/h1_lgbm.pkl
    FULL_CODE/h1_triage/models/cv_report.txt
"""
from __future__ import annotations
import argparse, os, sys
from pathlib import Path

import numpy as np
import pandas as pd

# Allow: cd project_root && python -m FULL_CODE.h1_triage.train
# or:    cd FULL_CODE   && python -m h1_triage.train
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from FULL_CODE.h1_triage.utils.vitals import clean, _age_years, level1_vital, danger_zone_vitals
from FULL_CODE.h1_triage.utils.text_features import extract
from FULL_CODE.h1_triage.utils.red_flags import evaluate_red_flags
from FULL_CODE.h1_triage.models.rules_engine import evaluate as rules_evaluate, ABSTAIN
from FULL_CODE.h1_triage.models.ml_model import (
    TriageModel, build_feature_dataframe, under_triage_weights, MODEL_PATH,
)


def load_train(data_dir: str) -> pd.DataFrame:
    intake = pd.read_csv(os.path.join(data_dir, "intake_train.csv"), encoding="utf-8")
    labels = pd.read_csv(os.path.join(data_dir, "train_labels.csv"), encoding="utf-8")
    df = intake.merge(labels[["visit_id", "triage_level"]], on="visit_id", how="inner")
    print(f"[train] rows={len(df)}  level dist:\n{df.triage_level.value_counts().sort_index()}")
    return df


def custom_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict:
    acc = (y_true == y_pred).mean()
    under = (y_pred > y_true).mean()
    em = y_true <= 2
    em_recall = (y_pred[em] <= 2).mean() if em.sum() > 0 else float("nan")
    return {
        "accuracy":        round(float(acc),      4),
        "safety":          round(float(1-under),  4),
        "em_recall":       round(float(em_recall),4) if em_recall==em_recall else None,
        "under_triage":    round(float(under),    4),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir",  default=os.path.join(Path(__file__).parent.parent.parent, "data"))
    ap.add_argument("--model-out", default=MODEL_PATH)
    ap.add_argument("--cv",        type=int, default=5)
    args = ap.parse_args()

    df = load_train(str(args.data_dir))

    print("[train] Building feature matrix …")
    X = build_feature_dataframe(df)
    y = df["triage_level"].values.astype(int)
    print(f"[train] Feature matrix: {X.shape}")

    sw = under_triage_weights(y)

    if args.cv > 0:
        from sklearn.model_selection import StratifiedKFold
        kf = StratifiedKFold(n_splits=args.cv, shuffle=True, random_state=42)
        cv_rows = []
        for fold, (tr, va) in enumerate(kf.split(X, y), 1):
            m = TriageModel()
            m.fit(X.iloc[tr], y[tr], sample_weight=sw[tr])
            preds = m.predict(X.iloc[va])
            metrics = custom_metrics(y[va], preds)
            cv_rows.append({"fold": fold, **metrics})
            print(f"  fold {fold}: {metrics}")
        avg = {k: round(float(np.nanmean([r[k] for r in cv_rows if r[k] is not None])), 4) for k in cv_rows[0] if k != "fold"}
        print(f"[train] CV avg: {avg}")
        rpt = "\n".join(str(r) for r in cv_rows) + f"\n\nAvg: {avg}"
        rpt_path = os.path.join(os.path.dirname(args.model_out), "cv_report.txt")
        Path(rpt_path).parent.mkdir(parents=True, exist_ok=True)
        Path(rpt_path).write_text(rpt)
        print(f"[train] CV report → {rpt_path}")

    print("[train] Fitting final model …")
    model = TriageModel()
    model.fit(X, y, sample_weight=sw)
    model.save(args.model_out)
    print("[train] Done.")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Train, validate, and save the full H1 pipeline.")
    ap.add_argument("--data-dir", default=str(Path(__file__).resolve().parents[2] / "data"))
    args = ap.parse_args()
    os.environ["H1_DATA_DIR"] = str(Path(args.data_dir).resolve())
    from FULL_CODE.h1_triage.honest_eval import main as train_full_pipeline
    train_full_pipeline()
