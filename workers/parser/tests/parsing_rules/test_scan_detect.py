"""Scan-detect fixtures for oi-rules/1. TS and Python must agree."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any, Literal, cast

from oi_worker.preprocess.scan_detect import ScanDetectFeatures, detect_scan

TEXT_LAYERS = ("trusted", "untrusted", "none")
REPO_ROOT = Path(__file__).resolve().parents[4]
FIXTURE_DIR = REPO_ROOT / "fixtures" / "parsing-rules" / "scan-detect"
MANIFEST_PATH = REPO_ROOT / "fixtures" / "parsing-rules" / "manifest.json"
RULESET_VERSION = "oi-rules/1"


def _read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _canonical_expected(expected: dict[str, str]) -> str:
    return json.dumps(expected, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _sha256_hex(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _fixture_paths() -> list[Path]:
    return sorted(FIXTURE_DIR.glob("*.json"))


def test_ac_70_records_oi_rules_1_in_the_fixture_manifest() -> None:
    manifest = _read_json(MANIFEST_PATH)
    assert manifest["rulesetVersion"] == RULESET_VERSION


def test_ac_70_lists_every_scan_detect_fixture_in_the_manifest() -> None:
    manifest = _read_json(MANIFEST_PATH)
    names = [f"scan-detect/{path.name}" for path in _fixture_paths()]
    listed = sorted(key for key in manifest["expectedSha256"] if key.startswith("scan-detect/"))
    assert names
    assert listed == names


def test_ac_75_ac_70_matches_expected_text_layer_for_each_fixture() -> None:
    manifest = _read_json(MANIFEST_PATH)
    for path in _fixture_paths():
        fixture = _read_json(path)
        features = cast(ScanDetectFeatures, fixture["features"])
        expected = fixture["expected"]
        actual = detect_scan(features)
        assert actual in TEXT_LAYERS
        assert actual == expected["textLayer"]
        assert {"textLayer": actual} == expected
        digest = _sha256_hex(_canonical_expected(expected))
        key = f"scan-detect/{path.name}"
        assert digest == manifest["expectedSha256"][key]


def test_returns_none_when_char_count_is_zero() -> None:
    features: ScanDetectFeatures = {
        "charCount": 0,
        "visibleCharRatio": 0.0,
        "invisibleTextRatio": 0.0,
        "largeImageCoverage": 0.99,
        "charInImageRatio": 0.0,
    }
    result: Literal["trusted", "untrusted", "none"] = detect_scan(features)
    assert result == "none"
