"""Shared department classifier features for training and inference."""
from __future__ import annotations

from ..models.ml_model import build_feature_row


def build_department_feature_row(row: dict) -> dict:
    features = build_feature_row(row)
    sex = str(row.get("sex", "") or "").strip().lower()
    pregnancy = str(row.get("pregnant", "") or "").strip().lower()
    features.update({
        "dept_sex_female": float(sex in {"f", "female"}),
        "dept_sex_male": float(sex in {"m", "male"}),
        "dept_sex_other": float(sex in {"other", "o"}),
        "dept_sex_missing": float(sex not in {"f", "female", "m", "male", "other", "o"}),
        "dept_pregnant_yes": float(pregnancy in {"y", "yes", "true", "1"}),
        "dept_pregnant_no": float(pregnancy in {"n", "no", "false", "0"}),
        "dept_pregnant_unknown": float(pregnancy not in {"y", "yes", "true", "1", "n", "no", "false", "0"}),
    })
    return features
