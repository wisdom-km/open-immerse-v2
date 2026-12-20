"""Paragraph fixtures for oi-rules/1. TS and Python must agree."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any, cast

from oi_worker.engines.modular_a.paragraphs import (
    SegmentParagraphsInput,
    segment_paragraphs,
)

REPO_ROOT = Path(__file__).resolve().parents[4]
FIXTURE_ROOT = REPO_ROOT / "fixtures" / "parsing-rules"
FIXTURE_DIR = FIXTURE_ROOT / "paragraphs"
SCAN_DETECT_DIR = FIXTURE_ROOT / "scan-detect"
MANIFEST_PATH = FIXTURE_ROOT / "manifest.json"
RULESET_VERSION = "oi-rules/1"


def _read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _canonical_expected(expected: dict[str, Any]) -> str:
    return json.dumps(expected, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _fixture_paths() -> list[Path]:
    return sorted(FIXTURE_DIR.glob("*.json"))


def test_ac_70_records_oi_rules_1_in_the_fixture_manifest() -> None:
    manifest = _read_json(MANIFEST_PATH)
    assert manifest["rulesetVersion"] == RULESET_VERSION


def test_ac_70_lists_every_scan_detect_and_paragraphs_fixture_in_the_manifest() -> None:
    manifest = _read_json(MANIFEST_PATH)
    names = [
        *[f"scan-detect/{path.name}" for path in sorted(SCAN_DETECT_DIR.glob("*.json"))],
        *[f"paragraphs/{path.name}" for path in _fixture_paths()],
    ]
    assert _fixture_paths()
    assert sorted(manifest["expectedSha256"]) == sorted(names)


def test_ac_76_ac_70_matches_expected_paragraphs_for_each_fixture() -> None:
    manifest = _read_json(MANIFEST_PATH)
    for path in _fixture_paths():
        fixture = _read_json(path)
        payload = cast(SegmentParagraphsInput, fixture["input"])
        expected = fixture["expected"]
        actual = segment_paragraphs(payload)
        assert actual == expected
        digest = _sha256_hex(_canonical_expected(expected))
        key = f"paragraphs/{path.name}"
        assert digest == manifest["expectedSha256"][key]


def test_ac_76_keeps_a_hyphenated_compound_in_the_original_sentence() -> None:
    payload: SegmentParagraphsInput = {
        "columnWidth": 400,
        "columnLeft": 72,
        "lines": [
            {
                "text": "The synthetic note keeps the k-",
                "x": 72,
                "y": 100,
                "width": 392,
                "height": 12,
            },
            {
                "text": "dependent term inside one sentence.",
                "x": 72,
                "y": 116,
                "width": 280,
                "height": 12,
            },
        ],
    }
    actual = segment_paragraphs(payload)
    assert len(actual["paragraphs"]) == 1
    text = actual["paragraphs"][0]["text"]
    assert text == "The synthetic note keeps the k-dependent term inside one sentence."
    assert "k -dependent" not in text


def _sha256_hex(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()
