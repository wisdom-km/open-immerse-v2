export { RULESET_VERSION } from "./domain/text-layer/ruleset-version.js";
export { detectScan } from "./domain/text-layer/scan-detect.js";
export { segmentParagraphs } from "./domain/text-layer/paragraphs.js";
export { extractFormulaSpans } from "./domain/formula-spans/formula-spans.js";
export type {
  PageTextLayer,
  ScanDetectFeatures,
} from "./domain/text-layer/scan-detect.js";
export type {
  Paragraph,
  ParagraphLine,
  SegmentParagraphsInput,
  SegmentParagraphsResult,
} from "./domain/text-layer/paragraphs.js";
export type {
  FormulaSpan,
  FormulaSpansResult,
} from "./domain/formula-spans/formula-spans.js";
