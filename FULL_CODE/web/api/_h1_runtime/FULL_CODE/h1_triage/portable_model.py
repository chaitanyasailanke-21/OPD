"""Portable, non-pickle storage for the H1 Group 1 model bundle.

The exported directory contains native LightGBM text models, JSON metadata and
vocabularies, and an NPZ of plain numeric logistic-regression coefficients.
No Python object deserialization is used by :func:`load_bundle`.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import lightgbm as lgb
import numpy as np
from scipy.sparse import hstack
from sklearn.feature_extraction.text import TfidfTransformer, TfidfVectorizer


FORMAT_VERSION = 1


class PortableLightGBMClassifier:
    def __init__(self, model_path: Path, classes: list[Any], feature_names: list[str]):
        self.booster = lgb.Booster(model_file=str(model_path))
        self.classes_ = np.asarray(classes)
        self.feature_names = list(feature_names)

    def predict_proba(self, X):
        if hasattr(X, "columns"):
            X = X.reindex(columns=self.feature_names, fill_value=-1.0)
        return np.asarray(self.booster.predict(X), dtype=float)


class PortableLogisticRegression:
    def __init__(self, coef: np.ndarray, intercept: np.ndarray, classes: list[Any]):
        self.coef_ = np.asarray(coef, dtype=float)
        self.intercept_ = np.asarray(intercept, dtype=float).reshape(-1)
        self.classes_ = np.asarray(classes)

    def predict_proba(self, X):
        logits = np.asarray(X @ self.coef_.T, dtype=float) + self.intercept_
        if logits.ndim == 1:
            logits = logits[:, None]
        if logits.shape[1] == 1 and len(self.classes_) == 2:
            positive = np.empty_like(logits[:, 0])
            nonnegative = logits[:, 0] >= 0
            positive[nonnegative] = 1.0 / (1.0 + np.exp(-logits[nonnegative, 0]))
            exp_value = np.exp(logits[~nonnegative, 0])
            positive[~nonnegative] = exp_value / (1.0 + exp_value)
            return np.column_stack((1.0 - positive, positive))
        logits -= logits.max(axis=1, keepdims=True)
        exp_logits = np.exp(logits)
        return exp_logits / exp_logits.sum(axis=1, keepdims=True)


class PortableTfidfUnion:
    """Rebuild the fitted word/character TF-IDF features from JSON vocabulary."""

    def __init__(self, components: list[dict[str, Any]]):
        self.components = []
        self.n_features = 0
        for component in components:
            params = component["params"]
            vocabulary = {str(k): int(v) for k, v in component["vocabulary"].items()}
            idf = np.asarray(component["idf"], dtype=float)
            if len(vocabulary) != len(idf) or sorted(vocabulary.values()) != list(range(len(idf))):
                raise ValueError("Portable vocabulary and IDF dimensions do not match.")
            vectorizer = TfidfVectorizer(
                analyzer=params["analyzer"],
                ngram_range=tuple(params["ngram_range"]),
                lowercase=params["lowercase"],
                strip_accents=params["strip_accents"],
                token_pattern=params["token_pattern"],
                sublinear_tf=params["sublinear_tf"],
                norm=params["norm"],
                dtype=np.dtype(params["dtype"]),
                vocabulary=vocabulary,
            )
            vectorizer._validate_vocabulary()
            vectorizer._tfidf = TfidfTransformer(
                norm=params["norm"], use_idf=True, smooth_idf=True,
                sublinear_tf=params["sublinear_tf"],
            )
            vectorizer._tfidf.idf_ = idf
            self.components.append({
                "vectorizer": vectorizer,
                "offset": self.n_features,
                "width": len(idf),
            })
            self.n_features += len(idf)

    def transform(self, texts):
        texts = ["" if not isinstance(value, str) else value for value in texts]
        pieces = [item["vectorizer"].transform(texts) for item in self.components]
        return hstack(pieces, format="csr", dtype=np.float64)


class PortableLevelCalibrator:
    def __init__(self, calibration: list[dict[str, list[float]]]):
        self.curves = [(np.asarray(curve["x"], dtype=float),
                        np.asarray(curve["y"], dtype=float)) for curve in calibration]

    def transform(self, probabilities):
        values = np.asarray(probabilities, dtype=float)
        calibrated = np.column_stack([
            np.interp(values[:, idx], x, y) for idx, (x, y) in enumerate(self.curves)
        ])
        calibrated = np.clip(calibrated, 1e-6, 1.0)
        return calibrated / calibrated.sum(axis=1, keepdims=True)


def export_bundle(bundle: dict, output_dir: str | Path, source_versions: dict | None = None) -> Path:
    """Export an already-fitted legacy in-memory bundle without pickle output."""
    output = Path(output_dir)
    output.mkdir(parents=True, exist_ok=True)
    level = bundle["level_model"].estimator
    department = bundle["dept_model"].estimator
    level.booster_.save_model(str(output / "triage_level.txt"))
    department.booster_.save_model(str(output / "department.txt"))

    components = []
    for name, vectorizer in bundle["rf_vectorizer"].transformer_list:
        components.append({
            "name": name,
            "params": {
                "analyzer": vectorizer.analyzer,
                "ngram_range": list(vectorizer.ngram_range),
                "lowercase": vectorizer.lowercase,
                "strip_accents": vectorizer.strip_accents,
                "token_pattern": vectorizer.token_pattern,
                "sublinear_tf": vectorizer.sublinear_tf,
                "norm": vectorizer.norm,
                "dtype": np.dtype(vectorizer.dtype).name,
            },
            "vocabulary": vectorizer.vocabulary_,
            "idf": vectorizer.idf_.tolist(),
        })

    rf_config = {}
    arrays = {}
    for index, (code, config) in enumerate(bundle["rf"].items()):
        model = config.get("model")
        entry = {"mode": config.get("mode", "none"), "threshold": float(config.get("thr", 0.5))}
        if model is not None:
            key = f"rf_{index:02d}"
            arrays[f"{key}_coef"] = np.asarray(model.coef_, dtype=np.float64)
            arrays[f"{key}_intercept"] = np.asarray(model.intercept_, dtype=np.float64)
            entry.update({"array_key": key, "classes": [int(x) for x in model.classes_]})
        rf_config[code] = entry
    np.savez_compressed(output / "redflag_coefficients.npz", **arrays)

    calibration = [{"x": iso.X_thresholds_.tolist(), "y": iso.y_thresholds_.tolist()}
                   for iso in bundle["calib"]._iso]
    from importlib.metadata import PackageNotFoundError, version
    exported_with = {}
    for package in ("numpy", "pandas", "scikit-learn", "scipy", "lightgbm"):
        try:
            exported_with[package] = version(package)
        except PackageNotFoundError:
            exported_with[package] = "not-installed"
    metadata = {
        "format_version": FORMAT_VERSION,
        "source_versions": source_versions or {},
        "exported_with": exported_with,
        "lightgbm_models": {
            "level_classes": [int(x) for x in level.classes_],
            "department_classes": [str(x) for x in department.classes_],
            "level_feature_names": list(level.booster_.feature_name()),
            "department_feature_names": list(department.booster_.feature_name()),
        },
        "text_components": components,
        "red_flags": rf_config,
        "red_flag_classes": list(rf_config),
        "calibration": calibration,
        "dept_cfg": bundle["dept_cfg"],
        "p_assess": float(bundle["p_assess"]),
        "max_abstain_rate": bundle.get("max_abstain_rate"),
    }
    (output / "model.json").write_text(
        json.dumps(metadata, ensure_ascii=False, default=lambda value: value.item() if isinstance(value, np.generic) else str(value)),
        encoding="utf-8",
    )
    return output


def load_bundle(model_dir: str | Path) -> dict:
    """Load the portable model; this path intentionally never reads pickle."""
    root = Path(model_dir)
    metadata = json.loads((root / "model.json").read_text(encoding="utf-8"))
    if metadata.get("format_version") != FORMAT_VERSION:
        raise ValueError("Unsupported portable model format version.")
    models = metadata["lightgbm_models"]
    from FULL_CODE.h1_triage.decision import EstimatorWrapper
    level = PortableLightGBMClassifier(root / "triage_level.txt", models["level_classes"], models["level_feature_names"])
    dept = PortableLightGBMClassifier(root / "department.txt", models["department_classes"], models["department_feature_names"])
    vectorizer = PortableTfidfUnion(metadata["text_components"])
    arrays = np.load(root / "redflag_coefficients.npz", allow_pickle=False)
    rf = {}
    for code, config in metadata["red_flags"].items():
        model = None
        if "array_key" in config:
            key = config["array_key"]
            model = PortableLogisticRegression(arrays[f"{key}_coef"], arrays[f"{key}_intercept"], config["classes"])
        rf[code] = {"mode": config["mode"], "thr": config["threshold"], "model": model}
    return {
        "level_model": EstimatorWrapper(level),
        "dept_model": EstimatorWrapper(dept),
        "calib": PortableLevelCalibrator(metadata["calibration"]),
        "rf_vectorizer": vectorizer,
        "rf": rf,
        "dept_cfg": metadata["dept_cfg"],
        "p_assess": metadata["p_assess"],
        "max_abstain_rate": metadata["max_abstain_rate"],
    }
