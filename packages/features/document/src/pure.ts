export {
  assignStableBlockIds,
  fnv1a36,
  normalizeSeedText,
  quantizeBBox,
  stableBlockId,
} from "./domain/block-id.js";
export { bboxAlign, bboxAlignDetailed } from "./domain/bbox-align.js";
export type {
  AlignFallback,
  DetailedAlignedBlock,
  DetailedBboxAlignResult,
} from "./domain/bbox-align.js";
export { MATCH_THRESHOLD, normalizeMatchText } from "./domain/glyph-match.js";
