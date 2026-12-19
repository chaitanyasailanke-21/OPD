"""Build the three-part H1 team package from the reviewed working tree.

The synthetic organizer ZIP is used only to verify the test-ID sequence; it is
never copied into the submission package.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXPECTED_COLUMNS = ["visit_id", "triage_level", "department", "red_flags", "confidence"]
SKIP_DIRS = {
    ".git", "node_modules", "dist", "build", "coverage", ".next", ".vite",
    ".turbo", ".cache", "data", "__pycache__", ".pytest_cache",
    ".mypy_cache", ".ruff_cache", ".ipynb_checkpoints", "submission_candidate",
}
SKIP_SUFFIXES = {".db", ".sqlite", ".sqlite3", ".pkl", ".pickle", ".joblib", ".pyc"}


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def sha256_tree(folder: Path) -> str:
    digest = hashlib.sha256()
    for path in sorted(item for item in folder.rglob("*") if item.is_file()):
        digest.update(path.relative_to(folder).as_posix().encode("utf-8"))
        with path.open("rb") as handle:
            for block in iter(lambda: handle.read(1024 * 1024), b""):
                digest.update(block)
    return digest.hexdigest()


def csv_rows(path: Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle))


def allowed_file(path: Path, full_code: Path) -> bool:
    rel = path.relative_to(ROOT)
    parts = rel.parts
    if any(part in SKIP_DIRS for part in parts):
        return False
    if rel.as_posix().startswith("FULL_CODE/web/model_artifacts/"):
        # These legacy .joblib files are not imported by the local API. Keep
        # them in the repository, but don't ship a second ambiguous model.
        return False
    if path.suffix.lower() in SKIP_SUFFIXES:
        return False
    if path.name.lower().startswith(".env") and path.name not in {".env.example"}:
        return False
    if path.name.endswith(".zip") or path.name.endswith(".log"):
        return False
    return path.is_file()


def collect_files(full_code: Path) -> list[Path]:
    files = [ROOT / "README.md", ROOT / ".gitignore"]
    files.extend(path for path in full_code.rglob("*") if allowed_file(path, full_code))
    submission = ROOT / "submission" / "H1_predictions.csv"
    files.append(submission)
    missing = [str(path.relative_to(ROOT)) for path in files if not path.is_file()]
    if missing:
        raise SystemExit(f"Missing required package files: {missing}")
    return sorted(set(files), key=lambda path: path.relative_to(ROOT).as_posix())


def verify(data_pack: Path, files: list[Path]) -> dict:
    submission_path = ROOT / "submission" / "H1_predictions.csv"
    if list(csv.DictReader(submission_path.open(encoding="utf-8", newline="")))[0].keys() != dict.fromkeys(EXPECTED_COLUMNS).keys():
        raise SystemExit("Submission header does not exactly match the required five columns.")
    from FULL_CODE.h1_triage.official_evaluate import load_submission
    loaded = load_submission(str(submission_path))
    submission_ids = loaded["visit_id"].astype(str).tolist()

    with zipfile.ZipFile(data_pack) as archive:
        test_members = [name for name in archive.namelist() if Path(name).name == "intake_test.csv"]
        if len(test_members) != 1:
            raise SystemExit(f"Expected one intake_test.csv in organizer ZIP; found {len(test_members)}.")
        test_bytes = archive.read(test_members[0])
    test_ids = [row["visit_id"] for row in csv.DictReader(io.TextIOWrapper(io.BytesIO(test_bytes), encoding="utf-8", newline=""))]
    if len(submission_ids) != 8872 or len(test_ids) != 8872 or submission_ids != test_ids:
        raise SystemExit("Test CSV failed exact ordered ID-by-ID comparison with the organizer intake.")

    reports = ROOT / "FULL_CODE" / "h1_triage" / "reports"
    validation_predictions = csv_rows(reports / "validation_predictions.csv")
    validation_truth = csv_rows(reports / "validation_truth.csv")
    if len(validation_predictions) != 5533 or len(validation_truth) != 5533:
        raise SystemExit("Saved validation prediction/truth pair must contain 5,533 rows each.")
    if [r["visit_id"] for r in validation_predictions] != [r["visit_id"] for r in validation_truth]:
        raise SystemExit("Saved validation IDs are not aligned row for row.")
    manifest = json.loads((reports / "current_run_manifest.json").read_text(encoding="utf-8"))
    if sha256_tree(ROOT / "FULL_CODE" / "h1_triage" / "models" / "portable") != manifest["hashes"]["validation_scored_portable_model_sha256"]:
        raise SystemExit("Portable model hash does not match the validation run manifest.")
    if sha256_file(submission_path) != manifest["hashes"]["submission_csv_sha256"]:
        raise SystemExit("Submission file hash does not match the validation run manifest.")
    if len(loaded) != 8872:
        raise SystemExit("Official loader returned an unexpected submission row count.")

    with zipfile.ZipFile(data_pack) as archive:
        data_member = next(name for name in archive.namelist() if Path(name).name == "intake_test.csv")
        data_hash = hashlib.sha256(archive.read(data_member)).hexdigest()
    if data_hash != manifest["hashes"]["data_files_sha256"]["intake_test.csv"]:
        raise SystemExit("Organizer test input hash does not match the scored run manifest.")
    return {
        "submission_rows": len(loaded),
        "test_id_order_sha256": hashlib.sha256(("\n".join(test_ids) + "\n").encode()).hexdigest(),
        "validation_rows": len(validation_predictions),
        "validation_id_order_sha256": hashlib.sha256(("\n".join(r["visit_id"] for r in validation_truth) + "\n").encode()).hexdigest(),
        "portable_model_sha256": manifest["hashes"]["validation_scored_portable_model_sha256"],
        "submission_sha256": sha256_file(submission_path),
        "validation_primary_score": manifest.get("validation_score", "see reports/validation.json"),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--team-id", default="M1887", help="registered team identifier")
    parser.add_argument("--data-pack", type=Path, required=True, help="organizer ZIP, used for ID checking only")
    args = parser.parse_args()
    if not args.team_id.replace("_", "").replace("-", "").isalnum():
        raise SystemExit("Team ID may contain only letters, numbers, underscores and hyphens.")
    if not args.data_pack.is_file():
        raise SystemExit(f"Organizer data ZIP not found: {args.data_pack}")
    output = ROOT / f"{args.team_id}_H1.zip"
    if output.exists():
        raise SystemExit(f"Refusing to overwrite existing archive: {output.name}")
    full_code = ROOT / "FULL_CODE"
    files = collect_files(full_code)
    verification = verify(args.data_pack, files)
    report = json.loads((full_code / "h1_triage" / "reports" / "validation.json").read_text(encoding="utf-8"))
    package_manifest = {
        "team_id": args.team_id,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "top_level": [".gitignore", "FULL_CODE", "README.md", "submission"],
        "validation": report["score"],
        "verification": verification,
        "files": {path.relative_to(ROOT).as_posix(): sha256_file(path) for path in files},
        "exclusions": [".git", "data", "local databases", "environment files", "virtual environments", "node_modules", "dist", "legacy unused web/model_artifacts"],
    }
    with zipfile.ZipFile(output, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for path in files:
            archive.write(path, path.relative_to(ROOT).as_posix())
        archive.writestr(
            "FULL_CODE/h1_triage/reports/TEAM_PACKAGE_MANIFEST.json",
            json.dumps(package_manifest, indent=2) + "\n",
        )

    with zipfile.ZipFile(output) as archive:
        names = archive.namelist()
        roots = sorted({name.split("/", 1)[0] for name in names})
        if roots != package_manifest["top_level"]:
            raise SystemExit(f"Unexpected ZIP roots after creation: {roots}")
        if any(".env" in name.lower() and not name.lower().endswith(".env.example") for name in names):
            raise SystemExit("An environment file was found in the ZIP.")
        if any(part in SKIP_DIRS or part in {".git", ".venv"} for name in names for part in Path(name).parts):
            raise SystemExit("A forbidden local/cache directory was found in the ZIP.")
    print(f"PASS: official loader accepted {verification['submission_rows']} rows.")
    print(f"PASS: test IDs exactly match the organizer input in order ({verification['submission_rows']}).")
    print(f"PASS: validation IDs exactly align ({verification['validation_rows']}); model and CSV hashes match the scored run.")
    print(f"PASS: package structure inspected; created {output.name} with {len(names)} files.")


if __name__ == "__main__":
    main()
