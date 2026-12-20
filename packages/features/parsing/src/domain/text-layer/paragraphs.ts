import {
  INDENT_MIN_RATIO,
  PARAGRAPH_GAP_RATIO,
  SHORT_LINE_RATIO,
  SOFT_HYPHEN_MIN_PREFIX,
} from "./paragraph-thresholds.js";

export type ParagraphLine = Readonly<{
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  page?: number;
  column?: number;
}>;

export type SegmentParagraphsInput = Readonly<{
  columnWidth: number;
  columnLeft?: number;
  lines: readonly ParagraphLine[];
}>;

export type Paragraph = Readonly<{
  text: string;
  lineIndexes: readonly number[];
}>;

export type SegmentParagraphsResult = Readonly<{
  paragraphs: readonly Paragraph[];
}>;

const SENTENCE_END = /[.!?。！？]["'”’)\]}]*$/;
const LATIN_LOWER_START = /^[a-z]/;
const LATIN_OR_DIGIT_START = /^[A-Za-z0-9]/;
const LATIN_LETTER = /^[A-Za-z]$/;
const LATIN_OR_DIGIT = /^[A-Za-z0-9]$/;

export function segmentParagraphs(
  input: SegmentParagraphsInput,
): SegmentParagraphsResult {
  const lines = input.lines;
  if (lines.length === 0) {
    return { paragraphs: [] };
  }
  const medianHeight = median(lines.map((line) => line.height));
  const left = columnLeftOf(input);
  const paragraphs: Paragraph[] = [];
  let start = 0;
  for (let index = 1; index < lines.length; index += 1) {
    const previous = lines[index - 1];
    const current = lines[index];
    if (previous === undefined || current === undefined) {
      continue;
    }
    if (
      startsNewParagraph(
        previous,
        current,
        input.columnWidth,
        left,
        medianHeight,
      )
    ) {
      paragraphs.push(buildParagraph(lines, start, index));
      start = index;
    }
  }
  paragraphs.push(buildParagraph(lines, start, lines.length));
  return { paragraphs };
}

function startsNewParagraph(
  previous: ParagraphLine,
  current: ParagraphLine,
  columnWidth: number,
  columnLeft: number,
  medianHeight: number,
): boolean {
  if (!sameFlow(previous, current)) {
    return true;
  }
  if (isLargeGap(previous, current, medianHeight)) {
    return true;
  }
  if (isFirstLineIndent(previous, current, columnLeft, medianHeight)) {
    return true;
  }
  return isShortSentenceEnd(previous, columnWidth);
}

function sameFlow(previous: ParagraphLine, current: ParagraphLine): boolean {
  if (
    previous.page !== undefined &&
    current.page !== undefined &&
    previous.page !== current.page
  ) {
    return false;
  }
  if (
    previous.column !== undefined &&
    current.column !== undefined &&
    previous.column !== current.column
  ) {
    return false;
  }
  return true;
}

function isLargeGap(
  previous: ParagraphLine,
  current: ParagraphLine,
  medianHeight: number,
): boolean {
  if (medianHeight <= 0) {
    return false;
  }
  const gap = current.y - (previous.y + previous.height);
  return gap > PARAGRAPH_GAP_RATIO * medianHeight;
}

function isFirstLineIndent(
  previous: ParagraphLine,
  current: ParagraphLine,
  columnLeft: number,
  medianHeight: number,
): boolean {
  if (medianHeight <= 0) {
    return false;
  }
  const indent = current.x - columnLeft;
  return indent >= INDENT_MIN_RATIO * medianHeight && current.x > previous.x;
}

function isShortSentenceEnd(
  previous: ParagraphLine,
  columnWidth: number,
): boolean {
  if (columnWidth <= 0) {
    return false;
  }
  if (previous.width / columnWidth >= SHORT_LINE_RATIO) {
    return false;
  }
  return SENTENCE_END.test(previous.text.trim());
}

function buildParagraph(
  lines: readonly ParagraphLine[],
  start: number,
  end: number,
): Paragraph {
  const slice = lines.slice(start, end);
  return {
    text: joinParagraphLines(slice.map((line) => line.text)),
    lineIndexes: slice.map((_, offset) => start + offset),
  };
}

function joinParagraphLines(texts: readonly string[]): string {
  if (texts.length === 0) {
    return "";
  }
  const first = texts[0];
  let out = first === undefined ? "" : first.trim();
  for (let index = 1; index < texts.length; index += 1) {
    const next = texts[index];
    out = joinTwoLines(out, next === undefined ? "" : next.trim());
  }
  return out;
}

function joinTwoLines(left: string, right: string): string {
  if (right.length === 0) {
    return left;
  }
  if (left.length === 0) {
    return right;
  }
  if (isSoftHyphenBreak(left, right)) {
    return `${left.slice(0, -1)}${right}`;
  }
  if (isKeptHyphenBreak(left, right)) {
    return `${left}${right}`;
  }
  return `${left} ${right}`;
}

function isSoftHyphenBreak(left: string, right: string): boolean {
  if (!endsWithLineHyphen(left) || hyphenPrecededBySpace(left)) {
    return false;
  }
  if (!LATIN_LETTER.test(charBeforeHyphen(left))) {
    return false;
  }
  if (latinLetterRunBeforeHyphen(left) < SOFT_HYPHEN_MIN_PREFIX) {
    return false;
  }
  return LATIN_LOWER_START.test(right);
}

function isKeptHyphenBreak(left: string, right: string): boolean {
  if (!endsWithLineHyphen(left) || hyphenPrecededBySpace(left)) {
    return false;
  }
  if (!LATIN_OR_DIGIT.test(charBeforeHyphen(left))) {
    return false;
  }
  if (!LATIN_OR_DIGIT_START.test(right)) {
    return false;
  }
  return !isSoftHyphenBreak(left, right);
}

function endsWithLineHyphen(text: string): boolean {
  return text.endsWith("-") || text.endsWith("\u2010");
}

function hyphenPrecededBySpace(text: string): boolean {
  if (text.length < 2) {
    return true;
  }
  return /\s/.test(text.charAt(text.length - 2));
}

function charBeforeHyphen(text: string): string {
  if (text.length < 2) {
    return "";
  }
  return text.charAt(text.length - 2);
}

function latinLetterRunBeforeHyphen(text: string): number {
  let count = 0;
  for (let index = text.length - 2; index >= 0; index -= 1) {
    if (!LATIN_LETTER.test(text.charAt(index))) {
      break;
    }
    count += 1;
  }
  return count;
}

function columnLeftOf(input: SegmentParagraphsInput): number {
  if (input.columnLeft !== undefined) {
    return input.columnLeft;
  }
  if (input.lines.length === 0) {
    return 0;
  }
  return Math.min(...input.lines.map((line) => line.x));
}

function median(values: readonly number[]): number {
  const ordered = [...values].sort((left, right) => left - right);
  const count = ordered.length;
  if (count === 0) {
    return 0;
  }
  const mid = Math.floor(count / 2);
  if (count % 2 === 1) {
    const value = ordered[mid];
    return value === undefined ? 0 : value;
  }
  const low = ordered[mid - 1];
  const high = ordered[mid];
  if (low === undefined || high === undefined) {
    return 0;
  }
  return (low + high) / 2;
}
