import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  extractFormulaSpans,
  type FormulaSpan,
  type FormulaSpansResult,
} from "../../src/index.js";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../../",
);
const fixtureDir = path.join(repoRoot, "fixtures/parsing-rules/formula-spans");
const scanDetectDir = path.join(repoRoot, "fixtures/parsing-rules/scan-detect");
const paragraphsDir = path.join(repoRoot, "fixtures/parsing-rules/paragraphs");
const manifestPath = path.join(
  repoRoot,
  "fixtures/parsing-rules/manifest.json",
);

type FormulaSpanFixture = Readonly<{
  input: Readonly<{ text: string }>;
  expected: FormulaSpansResult;
}>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readJson(filePath: string): unknown {
  return JSON.parse(readFileSync(filePath, "utf8")) as unknown;
}

function parseSpan(value: unknown): FormulaSpan {
  if (!isRecord(value)) {
    throw new Error("expected span must be an object");
  }
  const start = value["start"];
  const end = value["end"];
  const text = value["text"];
  if (
    typeof start !== "number" ||
    typeof end !== "number" ||
    typeof text !== "string"
  ) {
    throw new Error("expected span must contain start, end, and text");
  }
  return { start, end, text };
}

function parseFixture(value: unknown): FormulaSpanFixture {
  if (
    !isRecord(value) ||
    !isRecord(value["input"]) ||
    !isRecord(value["expected"])
  ) {
    throw new Error("fixture must contain input and expected");
  }
  const text = value["input"]["text"];
  const spans = value["expected"]["spans"];
  if (typeof text !== "string" || !Array.isArray(spans)) {
    throw new Error("fixture input.text and expected.spans are required");
  }
  return {
    input: { text },
    expected: { spans: spans.map(parseSpan) },
  };
}

function jsonNames(directory: string): string[] {
  return readdirSync(directory)
    .filter((name) => name.endsWith(".json"))
    .sort();
}

const fixtureNames = jsonNames(fixtureDir);

describe("formula-spans TS heuristics", () => {
  it("AC-70 keeps formula-spans fixtures synthetic and off the dual-side manifest", () => {
    expect(fixtureNames.length).toBeGreaterThan(0);
    const manifest = readJson(manifestPath);
    if (!isRecord(manifest) || !isRecord(manifest["expectedSha256"])) {
      throw new Error("manifest must record expectedSha256");
    }
    const keys = Object.keys(manifest["expectedSha256"]);
    expect(keys.some((key) => key.startsWith("formula-spans/"))).toBe(false);
    expect(jsonNames(scanDetectDir).length).toBeGreaterThan(0);
    expect(jsonNames(paragraphsDir).length).toBeGreaterThan(0);
  });

  for (const name of fixtureNames) {
    it(`AC-70 matches expected formula spans for ${name}`, () => {
      const fixture = parseFixture(readJson(path.join(fixtureDir, name)));
      const actual = extractFormulaSpans(fixture.input.text);
      expect(actual).toEqual(fixture.expected);
      for (const span of actual.spans) {
        expect(span.text.includes("[")).toBe(
          fixture.expected.spans.some((item) => item.text.includes("[")),
        );
        expect(span.text).not.toBe("H= 0");
        expect(fixture.input.text.slice(span.start, span.end)).toBe(span.text);
      }
    });
  }

  it("does not start or end a span inside a decimal", () => {
    const actual = extractFormulaSpans("H= 0.139 for the synthetic series");
    expect(actual.spans.map((span) => span.text)).toEqual(["H= 0.139"]);
    expect(actual.spans.some((span) => span.text === "H= 0")).toBe(false);
  });

  it("stops a relation before a citation bracket", () => {
    const actual = extractFormulaSpans("x = y + z [36]");
    expect(actual.spans.map((span) => span.text)).toEqual(["x = y + z"]);
  });
});
