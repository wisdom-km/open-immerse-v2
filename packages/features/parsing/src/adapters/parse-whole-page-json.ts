import type { Result } from "../application/ports/provider-call.js";

import {
  parsingFailure,
  type ParsingFailure,
} from "../domain/parsing-failure.js";

export function parseWholePageJson(
  text: string,
): Result<unknown, ParsingFailure> {
  const payload = unwrapModelText(text);
  if (payload.length === 0) {
    return { ok: false, error: parsingFailure("invalid_response") };
  }
  try {
    return { ok: true, value: JSON.parse(payload) as unknown };
  } catch {
    const sliced = sliceJsonValue(payload);
    if (sliced === null) {
      return { ok: false, error: parsingFailure("invalid_response") };
    }
    try {
      return { ok: true, value: JSON.parse(sliced) as unknown };
    } catch {
      return { ok: false, error: parsingFailure("invalid_response") };
    }
  }
}

export function unwrapModelText(text: string): string {
  const trimmed = text.trim();
  const fenced = fenceBody(trimmed);
  return fenced ?? trimmed;
}

function fenceBody(text: string): string | null {
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
  if (match === null) {
    return null;
  }
  const body = match[1];
  return body === undefined ? null : body.trim();
}

function sliceJsonValue(text: string): string | null {
  const objectStart = text.indexOf("{");
  const arrayStart = text.indexOf("[");
  const start = firstIndex(objectStart, arrayStart);
  if (start < 0) {
    return null;
  }
  const opener = text.charAt(start);
  const closer = opener === "{" ? "}" : "]";
  const end = text.lastIndexOf(closer);
  if (end <= start) {
    return null;
  }
  return text.slice(start, end + 1);
}

function firstIndex(left: number, right: number): number {
  if (left < 0) {
    return right;
  }
  if (right < 0) {
    return left;
  }
  return Math.min(left, right);
}
