import { citationEndAt } from "./citation-boundary.js";
import {
  endsInsideNumber,
  isDecimalPointAt,
  isDigit,
  snapEndToNumber,
  snapStartToNumber,
  startsInsideNumber,
} from "./number-boundary.js";

export type FormulaSpan = Readonly<{
  start: number;
  end: number;
  text: string;
}>;

export type FormulaSpansResult = Readonly<{
  spans: readonly FormulaSpan[];
}>;

const RELATION_MARK = /[=<>≤≥≠≈]/;
const MATH_SYMBOL = /[=<>≤≥≠≈+\-−*/^_.,()[\]{}|:]/;
const GREEK = /[\u0370-\u03FF]/;
const LATIN = /[A-Za-z]/;
const PROSE_WORD =
  /^(?:and|or|the|for|with|from|into|over|than|that|this|are|was|were|not|but|also|let|then|when|have|has|had|been|being|will|shall|can|may|its|our|per)$/i;

export function extractFormulaSpans(text: string): FormulaSpansResult {
  if (text.trim().length === 0) {
    return { spans: [] };
  }
  const spans: FormulaSpan[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const mark = nextRelationIndex(text, cursor);
    if (mark < 0) {
      break;
    }
    const span = spanAround(text, mark);
    if (span === null) {
      cursor = mark + 1;
      continue;
    }
    spans.push(span);
    cursor = span.end;
  }
  return { spans };
}

function nextRelationIndex(text: string, from: number): number {
  for (let index = from; index < text.length; index += 1) {
    if (RELATION_MARK.test(text.charAt(index))) {
      return index;
    }
  }
  return -1;
}

function spanAround(text: string, mark: number): FormulaSpan | null {
  let start = expandLeft(text, mark);
  let end = expandRight(text, mark);
  start = snapStartToNumber(text, start);
  end = snapEndToNumber(text, end);
  start = trimLeft(text, start, end);
  end = trimRight(text, start, end);
  if (start >= end) {
    return null;
  }
  if (startsInsideNumber(text, start) || endsInsideNumber(text, end)) {
    return null;
  }
  const slice = text.slice(start, end);
  if (!RELATION_MARK.test(slice)) {
    return null;
  }
  return { start, end, text: slice };
}

function expandLeft(text: string, mark: number): number {
  let start = mark;
  while (start > 0) {
    const next = stepLeft(text, start);
    if (next === start) {
      break;
    }
    start = next;
  }
  return start;
}

function expandRight(text: string, mark: number): number {
  let end = mark + 1;
  if (text.charAt(mark) === "<" || text.charAt(mark) === ">") {
    if (text.charAt(end) === "=") {
      end += 1;
    }
  }
  while (end < text.length) {
    const next = stepRight(text, end);
    if (next === end) {
      break;
    }
    end = next;
  }
  return end;
}

function stepLeft(text: string, start: number): number {
  const previous = start - 1;
  const char = text.charAt(previous);
  if (/\s/.test(char)) {
    return stepLeftAcrossSpace(text, start);
  }
  if (isMathChar(text, previous) && !startsProseWord(text, previous)) {
    return previous;
  }
  if (LATIN.test(char)) {
    return includeLeftWord(text, previous);
  }
  return start;
}

function stepRight(text: string, end: number): number {
  const citation = citationEndAt(text, skipSpace(text, end));
  if (citation !== null && skipSpace(text, end) >= end) {
    const openIndex = skipSpace(text, end);
    if (openIndex === end || onlySpace(text, end, openIndex)) {
      return end;
    }
  }
  const char = text.charAt(end);
  if (/\s/.test(char)) {
    return stepRightAcrossSpace(text, end);
  }
  if (citationEndAt(text, end) !== null) {
    return end;
  }
  if (isMathChar(text, end) && !startsProseWord(text, end)) {
    return end + 1;
  }
  if (LATIN.test(char)) {
    return includeRightWord(text, end);
  }
  return end;
}

function stepLeftAcrossSpace(text: string, start: number): number {
  let cursor = start - 1;
  while (cursor > 0 && /\s/.test(text.charAt(cursor - 1))) {
    cursor -= 1;
  }
  if (cursor === 0) {
    return start;
  }
  const before = cursor - 1;
  if (citationEndAt(text, before) !== null) {
    return start;
  }
  if (isMathChar(text, before) && !startsProseWord(text, before)) {
    return before;
  }
  if (LATIN.test(text.charAt(before))) {
    const wordStart = includeLeftWord(text, before);
    return wordStart === before + 1 ? start : wordStart;
  }
  return start;
}

function stepRightAcrossSpace(text: string, end: number): number {
  let cursor = end;
  while (cursor < text.length && /\s/.test(text.charAt(cursor))) {
    cursor += 1;
  }
  if (cursor >= text.length) {
    return end;
  }
  if (citationEndAt(text, cursor) !== null) {
    return end;
  }
  if (isMathChar(text, cursor) && !startsProseWord(text, cursor)) {
    return cursor + 1;
  }
  if (LATIN.test(text.charAt(cursor))) {
    const wordEnd = includeRightWord(text, cursor);
    return wordEnd === cursor ? end : wordEnd;
  }
  return end;
}

function includeLeftWord(text: string, letterIndex: number): number {
  let start = letterIndex;
  while (start > 0 && LATIN.test(text.charAt(start - 1))) {
    start -= 1;
  }
  const word = text.slice(start, letterIndex + 1);
  if (isProseWord(word)) {
    return letterIndex + 1;
  }
  return start;
}

function includeRightWord(text: string, letterIndex: number): number {
  let end = letterIndex + 1;
  while (end < text.length && LATIN.test(text.charAt(end))) {
    end += 1;
  }
  const word = text.slice(letterIndex, end);
  if (isProseWord(word)) {
    return letterIndex;
  }
  return end;
}

function startsProseWord(text: string, index: number): boolean {
  if (!LATIN.test(text.charAt(index))) {
    return false;
  }
  let start = index;
  while (start > 0 && LATIN.test(text.charAt(start - 1))) {
    start -= 1;
  }
  let end = index + 1;
  while (end < text.length && LATIN.test(text.charAt(end))) {
    end += 1;
  }
  return isProseWord(text.slice(start, end));
}

function isProseWord(word: string): boolean {
  if (word.length >= 4) {
    return true;
  }
  return PROSE_WORD.test(word);
}

function isMathChar(text: string, index: number): boolean {
  const char = text.charAt(index);
  if (isDigit(char) || GREEK.test(char) || MATH_SYMBOL.test(char)) {
    return true;
  }
  if (char === ".") {
    return isDecimalPointAt(text, index);
  }
  return false;
}

function skipSpace(text: string, from: number): number {
  let cursor = from;
  while (cursor < text.length && /\s/.test(text.charAt(cursor))) {
    cursor += 1;
  }
  return cursor;
}

function onlySpace(text: string, start: number, end: number): boolean {
  for (let index = start; index < end; index += 1) {
    if (!/\s/.test(text.charAt(index))) {
      return false;
    }
  }
  return true;
}

function trimLeft(text: string, start: number, end: number): number {
  let cursor = start;
  while (cursor < end && /\s/.test(text.charAt(cursor))) {
    cursor += 1;
  }
  return cursor;
}

function trimRight(text: string, start: number, end: number): number {
  let cursor = end;
  while (cursor > start && /\s/.test(text.charAt(cursor - 1))) {
    cursor -= 1;
  }
  return cursor;
}
