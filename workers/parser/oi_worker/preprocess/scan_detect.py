"""Per-page text-layer scan detection. Pure rules for oi-rules/1."""

from typing import Literal, TypedDict

# Temporary thresholds. Pending M3 calibration; bump to oi-rules/2 if output changes.
NONE_MAX_CHAR_COUNT = 0
UNTRUSTED_INVISIBLE_TEXT_RATIO = 0.8
TRUSTED_MIN_VISIBLE_CHAR_RATIO = 0.5
UNTRUSTED_LARGE_IMAGE_COVERAGE = 0.8
UNTRUSTED_CHAR_IN_IMAGE_RATIO = 0.8

PageTextLayer = Literal["trusted", "untrusted", "none"]


class ScanDetectFeatures(TypedDict):
    charCount: int
    visibleCharRatio: float
    invisibleTextRatio: float
    largeImageCoverage: float
    charInImageRatio: float


def detect_scan(features: ScanDetectFeatures) -> PageTextLayer:
    if features["charCount"] <= NONE_MAX_CHAR_COUNT:
        return "none"
    if features["invisibleTextRatio"] >= UNTRUSTED_INVISIBLE_TEXT_RATIO:
        return "untrusted"
    if features["visibleCharRatio"] < TRUSTED_MIN_VISIBLE_CHAR_RATIO:
        return "untrusted"
    if (
        features["largeImageCoverage"] >= UNTRUSTED_LARGE_IMAGE_COVERAGE
        and features["charInImageRatio"] >= UNTRUSTED_CHAR_IN_IMAGE_RATIO
    ):
        return "untrusted"
    return "trusted"
