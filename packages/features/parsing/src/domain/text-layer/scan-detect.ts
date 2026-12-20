import {
  NONE_MAX_CHAR_COUNT,
  TRUSTED_MIN_VISIBLE_CHAR_RATIO,
  UNTRUSTED_CHAR_IN_IMAGE_RATIO,
  UNTRUSTED_INVISIBLE_TEXT_RATIO,
  UNTRUSTED_LARGE_IMAGE_COVERAGE,
} from "./scan-detect-thresholds.js";

export type PageTextLayer = "trusted" | "untrusted" | "none";

export type ScanDetectFeatures = Readonly<{
  charCount: number;
  visibleCharRatio: number;
  invisibleTextRatio: number;
  largeImageCoverage: number;
  charInImageRatio: number;
}>;

export function detectScan(features: ScanDetectFeatures): PageTextLayer {
  if (features.charCount <= NONE_MAX_CHAR_COUNT) {
    return "none";
  }
  if (features.invisibleTextRatio >= UNTRUSTED_INVISIBLE_TEXT_RATIO) {
    return "untrusted";
  }
  if (features.visibleCharRatio < TRUSTED_MIN_VISIBLE_CHAR_RATIO) {
    return "untrusted";
  }
  if (
    features.largeImageCoverage >= UNTRUSTED_LARGE_IMAGE_COVERAGE &&
    features.charInImageRatio >= UNTRUSTED_CHAR_IN_IMAGE_RATIO
  ) {
    return "untrusted";
  }
  return "trusted";
}
