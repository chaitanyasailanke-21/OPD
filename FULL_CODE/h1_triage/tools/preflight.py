#!/usr/bin/env python3
"""Read-only H1 repository/submission preflight. Writes only under audit/."""
from __future__ import annotations

import csv
import importlib.util
import json
import math
import os
import re
import subprocess
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[3]
AUDIT = ROOT / "FULL_CODE" / "docs" / "audit"
SUBMISSION = ROOT / "submission" / "H1_predictions.csv"
TEST = ROOT / "data" / "intake_test.csv"
PACK = ROOT / "H1_OPD_Triage_Assistant"
EVALUATOR = PACK / "evaluate.py"
ALLOWED_TOP = {"README.md", "submission", "FULL_CODE", ".gitignore", "LICENSE"}
EXPECTED_COLUMNS = ["visit_id", "triage_level", "department", "red_flags", "confidence"]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


def git(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True, check=False)


def check(name: str, ok: bool, reason: str) -> bool:
    print(f"{'PASS' if ok else 'FAIL'} {name}: {reason}")
    return ok


def load_codes(path: Path, candidates: tuple[str, ...]) -> set[str]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            return set()
        key = next((c for c in candidates if c in reader.fieldnames), reader.fieldnames[0])
        return {str(row.get(key, "")).strip() for row in reader if str(row.get(key, "")).strip()}


def main() -> int:
    failures = 0
    top_result = git("ls-tree", "--name-only", "HEAD")
    top = set(top_result.stdout.splitlines())
    ok = top_result.returncode == 0 and top <= ALLOWED_TOP and {"README.md", "submission", "FULL_CODE", ".gitignore"} <= top
    failures += not check("L1", ok, f"tracked top-level entries={sorted(top)}; allowed={sorted(ALLOWED_TOP)}")

    tracked = git("ls-files", "--", "submission/H1_predictions.csv")
    failures += not check("L2", tracked.stdout.strip() == "submission/H1_predictions.csv", "submission prediction is tracked" if tracked.stdout.strip() else "submission prediction is not tracked")
    ignored = git("check-ignore", "-q", "submission/H1_predictions.csv")
    failures += not check("L3", ignored.returncode == 1, ".gitignore does not exclude submission/H1_predictions.csv" if ignored.returncode == 1 else ".gitignore excludes prediction or check failed")

    ignore_text = (ROOT / ".gitignore").read_text(encoding="utf-8", errors="replace")
    rules = [line.strip() for line in ignore_text.splitlines() if line.strip() and not line.lstrip().startswith("#")]
    def ignored(required: str) -> bool:
        alternatives = {
            "data/": {"data/", "/data/", "**/data/"},
            "models/": {"models/", "/models/", "**/models/"},
            ".env": {".env", ".env*", "**/.env*"},
            ".venv/": {".venv/", "/.venv/", "**/.venv/"},
            "node_modules/": {"node_modules/", "**/node_modules/"},
        }
        return bool(set(rules) & alternatives[required])
    required = {"data/", "models/", ".env", ".venv/", "node_modules/"}
    missing_rules = sorted(x for x in required if not ignored(x))
    failures += not check("L4", not missing_rules, f"missing required ignore entries={missing_rules}")

    outside = []
    code_ext = {".py", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".sh", ".ps1", ".ipynb"}
    for item in git("ls-files").stdout.splitlines():
        path = Path(item)
        if path.parts and path.parts[0] not in {"FULL_CODE", "README.md", "LICENSE", ".gitignore"} and path.suffix.lower() in code_ext:
            outside.append(item)
    failures += not check("L5", not outside, f"code paths outside FULL_CODE={outside[:12]}" if outside else "all tracked code paths are inside FULL_CODE")

    # L6 never opens .env files; tracked paths, file sizes, secret scan and history are inspected separately.
    tracked_paths = git("ls-files").stdout.splitlines()
    env_paths = [p for p in tracked_paths if Path(p).name.lower().startswith(".env")]
    large_tracked = []
    for name in tracked_paths:
        p = ROOT / name
        try:
            size = p.stat().st_size
        except OSError:
            continue
        if size >= 10 * 1024 * 1024:
            large_tracked.append((name, size))
    history = subprocess.run([sys.executable, str(AUDIT / "history_inventory.py")], capture_output=True, text=True, check=False)
    history_ok = history.returncode == 0
    try:
        hdata = json.loads(history.stdout) if history_ok else {}
    except json.JSONDecodeError:
        hdata = {}
    historical_large = hdata.get("large_historical_paths", [])
    historical_datasets = hdata.get("historical_dataset_or_model_paths", [])
    scanner = subprocess.run(["node", str(ROOT / "FULL_CODE/web/scripts/secret_scan.mjs")], cwd=ROOT, capture_output=True, text=True, check=False)
    secret_ok = scanner.returncode == 0
    history_secret_run = subprocess.run([sys.executable, str(AUDIT / "history_secret_scan.py")], capture_output=True, text=True, check=False)
    try:
        history_secret_data = json.loads(history_secret_run.stdout) if history_secret_run.returncode == 0 else {}
    except json.JSONDecodeError:
        history_secret_data = {}
    history_secrets_clean = history_secret_run.returncode == 0 and not history_secret_data.get("findings")
    no_datasets = not any(p.startswith("data/") for p in tracked_paths)
    no_large_current = not large_tracked
    no_historical_risk = not historical_large and not historical_datasets
    l6_ok = not env_paths and no_datasets and no_large_current and no_historical_risk and secret_ok and history_ok and history_secrets_clean
    history_secret_status = ("PASS" if history_secrets_clean else
                             f"FAIL ({len(history_secret_data.get('findings', []))} key-shaped finding(s))" if history_secret_run.returncode == 0 else "NOT RUN")
    detail = (f"tracked env paths={env_paths}; tracked data/ paths={no_datasets is False}; "
              f"large current files={[(p, n) for p, n in large_tracked]}; historical large paths={historical_large[:8]}; "
              f"historical dataset/model paths={historical_datasets[:8]}; current secret scan={'PASS' if secret_ok else 'FAIL'}; "
              f"history secret scan={history_secret_status}; history inventory={'PASS' if history_ok else 'FAIL'}")
    failures += not check("L6", l6_ok, detail)

    readme = (ROOT / "README.md").read_text(encoding="utf-8", errors="replace")
    own_readme = "Chandrapuri Hospital Triage Project" in readme and "H1 OPD Triage Assistant" not in readme[:500]
    failures += not check("L7", own_readme, "root README is project-authored" if own_readme else "README authorship/content needs review")

    portable_dir = Path(os.environ.get(
        "H1_MODEL_DIR", ROOT / "FULL_CODE" / "h1_triage" / "models" / "portable"
    ))
    try:
        from FULL_CODE.h1_triage.portable_model import load_bundle
        portable_bundle = load_bundle(portable_dir)
        portable_ok = (portable_bundle["level_model"].estimator.booster.num_feature() > 0
                       and portable_bundle["dept_model"].estimator.booster.num_feature() > 0
                       and portable_bundle["rf_vectorizer"].n_features > 0
                       and len(portable_bundle["calib"].curves) == 5)
        portable_detail = (f"loaded non-pickle text/JSON/NPZ artifacts; level_features="
                          f"{portable_bundle['level_model'].estimator.booster.num_feature()}; "
                          f"department_features={portable_bundle['dept_model'].estimator.booster.num_feature()}; "
                          f"text_features={portable_bundle['rf_vectorizer'].n_features}")
    except Exception as exc:
        portable_ok = False
        portable_detail = f"portable model load failed ({type(exc).__name__}: {str(exc)[:160]})"
    failures += not check("M1", portable_ok, portable_detail)

    raw = b""
    try:
        raw = SUBMISSION.read_bytes()
        text = raw.decode("utf-8-sig")
        header = next(csv.reader(text.splitlines()), [])
        s1 = bool(raw) and not raw.startswith(b"\xef\xbb\xbf") and header == EXPECTED_COLUMNS
    except (OSError, UnicodeDecodeError, csv.Error):
        text = ""
        header = []
        s1 = False
    failures += not check("S1", s1, f"UTF-8 CSV parsed; BOM={'present' if raw.startswith(bytes.fromhex('efbbbf')) else 'absent'}; header={header}")

    try:
        sub = pd.read_csv(SUBMISSION, dtype=str, keep_default_na=False, encoding="utf-8")
        test = pd.read_csv(TEST, dtype={"visit_id": str}, keep_default_na=False, encoding="utf-8")
        data_ready = True
    except Exception as exc:
        sub, test, data_ready = pd.DataFrame(), pd.DataFrame(), False
        failures += 1
        print(f"FAIL S2-S10: cannot read submission/test input ({type(exc).__name__})")
    if data_ready:
        failures += not check("S2", list(sub.columns) == EXPECTED_COLUMNS, f"columns={list(sub.columns)}")
        ids = sub.get("visit_id", pd.Series(dtype=str)).astype(str)
        expected_ids = test.get("visit_id", pd.Series(dtype=str)).astype(str)
        missing = sorted(set(expected_ids) - set(ids))
        extra = sorted(set(ids) - set(expected_ids))
        duplicate_count = int(ids.duplicated().sum())
        s3 = len(ids) == len(expected_ids) and duplicate_count == 0 and not missing and not extra and bool((ids.str.strip() != "").all())
        failures += not check("S3", s3, f"rows={len(ids)}/{len(expected_ids)}; duplicates={duplicate_count}; missing={len(missing)}; extras={len(extra)}; empty_ids={int((ids.str.strip() == '').sum())}")

        levels = sub.get("triage_level", pd.Series(dtype=str)).astype(str)
        bad_levels = sorted(set(levels) - {"1", "2", "3", "4", "5", "ABSTAIN"})
        failures += not check("S4", not bad_levels and bool((levels != "").all()), f"invalid values={bad_levels[:8]}; counts={levels.value_counts().to_dict()}")

        departments = {d.casefold(): d for d in load_codes(ROOT / "data/departments.csv", ("department", "name", "department_name"))}
        dept = sub.get("department", pd.Series(dtype=str)).astype(str)
        abstain = levels.str.upper() == "ABSTAIN"
        bad_dept = [d for d, a in zip(dept, abstain) if (d == "" and not a) or (d != "" and d.casefold() not in departments) or d != d.strip()]
        nonempty_abstain_dept = int(((abstain) & (dept != "")).sum())
        failures += not check("S5", not bad_dept and nonempty_abstain_dept == 0, f"invalid departments={len(bad_dept)}; ABSTAIN with department={nonempty_abstain_dept}")

        codes = load_codes(ROOT / "data/red_flag_codes.csv", ("code", "red_flag_code", "red_flag"))
        bad_flags = []
        for idx, cell in enumerate(sub.get("red_flags", pd.Series(dtype=str)).astype(str)):
            if not cell:
                continue
            parts = cell.split(";")
            if any(not x or x != x.strip() for x in parts) or len(parts) != len(set(parts)) or any(x not in codes for x in parts) or "," in cell or "|" in cell:
                bad_flags.append(idx)
        failures += not check("S6", not bad_flags, f"invalid red-flag rows={len(bad_flags)}; allowed codes={len(codes)}")

        conf = sub.get("confidence", pd.Series(dtype=str)).astype(str)
        invalid_conf = []
        for i, v in enumerate(conf):
            if not v:
                continue
            try:
                x = float(v)
                if not math.isfinite(x) or not 0 <= x <= 1:
                    invalid_conf.append(i)
            except ValueError:
                invalid_conf.append(i)
        failures += not check("S7", not invalid_conf, f"invalid nonempty confidence cells={len(invalid_conf)}")

        try:
            spec = importlib.util.spec_from_file_location("organizer_evaluate", EVALUATOR)
            module = importlib.util.module_from_spec(spec)
            assert spec and spec.loader
            spec.loader.exec_module(module)
            module.load_submission(str(SUBMISSION))
            s8 = True
            reason = "organizer loader accepted submission"
        except BaseException as exc:
            s8 = False
            reason = f"organizer loader failed ({type(exc).__name__})"
        failures += not check("S8", s8, reason)

        val_sub, val_truth = ROOT / "FULL_CODE/docs/reports/validation_predictions.csv", ROOT / "FULL_CODE/docs/reports/validation_truth.csv"
        score_out = AUDIT / "official_m1_validation_score.json"
        score_txt = AUDIT / "official_m1_validation_score.txt"
        if val_sub.exists() and val_truth.exists():
            run = subprocess.run([sys.executable, str(EVALUATOR), "--submission", str(val_sub), "--truth", str(val_truth), "--out", str(score_out)], cwd=ROOT, capture_output=True, text=True, check=False)
            score_txt.write_text(run.stdout + run.stderr, encoding="utf-8")
            failures += not check("S9", run.returncode == 0 and score_out.exists(), "official scorer ran on saved M1 validation predictions/truth; not the hidden test")
        else:
            failures += not check("S9", False, "compatible saved validation prediction/truth files missing")

        flag_empty = int((sub.get("red_flags", pd.Series(dtype=str)).astype(str) == "").sum())
        dept_hist = dept.value_counts().to_dict()
        distribution = {"abstain_share": round(float(abstain.mean()), 6), "level_1_2_share": round(float(levels.isin(["1", "2"]).mean()), 6), "empty_red_flags_share": round(flag_empty / max(1, len(sub)), 6), "department_histogram": dept_hist}
        (AUDIT / "submission_distribution.json").write_text(json.dumps(distribution, indent=2), encoding="utf-8")
        failures += not check("S10", len(sub) == len(expected_ids), f"measured distribution={json.dumps(distribution, sort_keys=True)}; no organizer threshold is defined for 'extreme'")

    print(f"PREFLIGHT {'PASS' if failures == 0 else 'FAIL'}: {failures} failed check(s); checks may still be incomplete if source files are missing")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
