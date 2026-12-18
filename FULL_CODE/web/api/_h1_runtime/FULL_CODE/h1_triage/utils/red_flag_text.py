"""Text inputs and fixed keyword hits for H1 red-flag classifiers."""
from __future__ import annotations

from typing import Any, Mapping

import pandas as pd

from .keywords import RF_KEYWORDS
from .text_features import extract
from .vitals import _age_years, clean


def _text(value: Any) -> str:
    if value is None:
        return ""
    try:
        if pd.isna(value):
            return ""
    except (TypeError, ValueError):
        pass
    return str(value).strip()


def row_text(row: Mapping[str, Any]) -> str:
    """Combine intake text with non-identifying age/sex/pregnancy context."""
    age = _age_years(row.get("age_years"), row.get("age_months"))
    age_group = "infant" if age < 0.25 else "child" if age < 12 else "adult" if age < 65 else "elderly"
    parts = [
        _text(row.get("chief_complaint")),
        _text(row.get("known_conditions")),
        _text(row.get("current_medications")),
        f"age_{age_group}",
        f"sex_{_text(row.get('sex')).lower()}",
        f"pregnant_{_text(row.get('pregnant')).lower()}",
    ]
    return " ".join(part for part in parts if part).lower()


def keyword_flags(row: Mapping[str, Any]) -> set[str]:
    """Apply the existing fixed complaint keywords used by the baseline."""
    complaint = _text(row.get("chief_complaint")).lower().strip()
    fired = {code for code, keywords in RF_KEYWORDS.items()
             if any(keyword in complaint for keyword in keywords)}

    age = _age_years(row.get("age_years"), row.get("age_months"))
    cv = clean(
        bp_systolic=row.get("bp_systolic"),
        bp_diastolic=row.get("bp_diastolic"),
        pulse_bpm=row.get("pulse_bpm"),
        temp_c=row.get("temp_c"),
        spo2_pct=row.get("spo2_pct"),
    )
    if age < 0.25 and cv.temp is not None and cv.temp >= 38.0:
        fired.add("RF_HIGH_FEVER_INFANT")
    return fired


def frame_keywords(frame: pd.DataFrame) -> list[set[str]]:
    return [keyword_flags(row) for row in frame.to_dict(orient="records")]


def _symptom_gate(row: Mapping[str, Any], code: str) -> bool:
    """Prevent text models from turning vitals or demographic correlations into symptom labels."""
    feature = {
        "RF_RESP_DISTRESS": "rf_resp_distress",
        "RF_ECLAMPSIA_SIGNS": "rf_eclampsia_signs",
    }.get(code)
    if feature is None:
        return True
    signals = extract(
        chief_complaint=_text(row.get("chief_complaint")),
        known_conditions=_text(row.get("known_conditions")),
        current_medications=_text(row.get("current_medications")),
        age_years=_age_years(row.get("age_years"), row.get("age_months")),
        age_months=row.get("age_months"),
        sex=_text(row.get("sex")),
        pregnant=_text(row.get("pregnant")),
    )
    return bool(signals.get(feature, 0.0))


def apply_red_flag_policies(frame: pd.DataFrame, bundle: Mapping[str, Any]) -> list[list[str]]:
    """Apply the saved per-code keyword/model policies to a whole batch."""
    policies = bundle.get("rf", {})
    vectorizer = bundle.get("rf_vectorizer")
    texts = [row_text(row) for row in frame.to_dict(orient="records")]
    matrix = vectorizer.transform(texts) if vectorizer is not None else None
    keywords = frame_keywords(frame)
    output = [set() for _ in range(len(frame))]
    for code, cfg in policies.items():
        mode = cfg.get("mode", "none")
        kw_hits = [code in row for row in keywords]
        if mode == "rule":
            hits = kw_hits
        elif mode in ("model", "union") and cfg.get("model") is not None and matrix is not None:
            model_hits = cfg["model"].predict_proba(matrix)[:, 1] >= cfg.get("thr", 0.5)
            hits = [bool(model_hits[i]) or (mode == "union" and kw_hits[i])
                    for i in range(len(frame))]
        elif mode == "union":
            hits = kw_hits
        else:
            hits = [False] * len(frame)
        if code in {"RF_RESP_DISTRESS", "RF_ECLAMPSIA_SIGNS"}:
            records = frame.to_dict(orient="records")
            hits = [bool(hit) and _symptom_gate(records[i], code)
                    for i, hit in enumerate(hits)]
        for i, hit in enumerate(hits):
            if hit:
                output[i].add(code)
    return [sorted(row) for row in output]
