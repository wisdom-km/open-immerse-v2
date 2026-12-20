import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  RULESET_VERSION,
  segmentParagraphs,
  type Paragraph,
  type ParagraphLine,
  type SegmentParagraphsInput,
  type SegmentParagraphsResult,
} from "../../src/index.js";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../../",
);
const fixtureRoot = path.join(repoRoot, "fixtures/parsing-rules");
const fixtureDir = path.join(fixtureRoot, "paragraphs");
const scanDetectDir = path.join(fixtureRoot, "scan-detect");
const manifestPath = path.join(fixtureRoot, "manifest.json");

type ParagraphFixture = Readonly<{
  input: SegmentParagraphsInput;
  expected: SegmentParagraphsResult;
}>;

type ParsingRulesManifest = Readonly<{
  rulesetVersion: string;
  expectedSha256: Readonly<Record<string, string>>;
}>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readJson(filePath: string): unknown {
  return JSON.parse(readFileSync(filePath, "utf8")) as unknown;
}

function parseLine(value: unknown): ParagraphLine {
  if (!isRecord(value)) {
    throw new Error("fixture line must be an object");
  }
  const text = value["text"];
  const x = value["x"];
  const y = value["y"];
  const width = value["width"];
  const height = value["height"];
  if (
    typeof text !== "string" ||
    typeof x !== "number" ||
    typeof y !== "number" ||
    typeof width !== "number" ||
    typeof height !== "number"
  ) {
    throw new Error("fixture line must contain text and geometry");
  }
  const line: {
    text: string;
    x: number;
    y: number;
    width: number;
    height: number;
    page?: number;
    column?: number;
  } = { text, x, y, width, height };
  if (typeof value["page"] === "number") {
    line.page = value["page"];
  }
  if (typeof value["column"] === "number") {
    line.column = value["column"];
  }
  return line;
}

function parseInput(value: unknown): SegmentParagraphsInput {
  if (!isRecord(value) || typeof value["columnWidth"] !== "number") {
    throw new Error("fixture input must contain columnWidth");
  }
  const rawLines = value["lines"];
  if (!Array.isArray(rawLines)) {
    throw new Error("fixture input must contain lines");
  }
  const input: {
    columnWidth: number;
    columnLeft?: number;
    lines: ParagraphLine[];
  } = {
    columnWidth: value["columnWidth"],
    lines: rawLines.map(parseLine),
  };
  if (typeof value["columnLeft"] === "number") {
    input.columnLeft = value["columnLeft"];
  }
  return input;
}

function parseParagraph(value: unknown): Paragraph {
  if (!isRecord(value) || typeof value["text"] !== "string") {
    throw new Error("expected paragraph must contain text");
  }
  const indexes = value["lineIndexes"];
  if (
    !Array.isArray(indexes) ||
    indexes.some((item) => typeof item !== "number")
  ) {
    throw new Error("expected paragraph must contain lineIndexes");
  }
  return { text: value["text"], lineIndexes: indexes };
}

function parseFixture(value: unknown): ParagraphFixture {
  if (!isRecord(value) || !isRecord(value["expected"])) {
    throw new Error("fixture must contain input and expected");
  }
  const paragraphs = value["expected"]["paragraphs"];
  if (!Array.isArray(paragraphs)) {
    throw new Error("expected.paragraphs must be an array");
  }
  return {
    input: parseInput(value["input"]),
    expected: { paragraphs: paragraphs.map(parseParagraph) },
  };
}

function parseManifest(value: unknown): ParsingRulesManifest {
  if (!isRecord(value) || typeof value["rulesetVersion"] !== "string") {
    throw new Error("manifest must record rulesetVersion");
  }
  const hashes = value["expectedSha256"];
  if (!isRecord(hashes)) {
    throw new Error("manifest must record expectedSha256");
  }
  const expectedSha256: Record<string, string> = {};
  for (const [key, digest] of Object.entries(hashes)) {
    if (typeof digest !== "string") {
      throw new Error("manifest sha256 values must be strings");
    }
    expectedSha256[key] = digest;
  }
  return { rulesetVersion: value["rulesetVersion"], expectedSha256 };
}

function canonicalExpected(expected: SegmentParagraphsResult): string {
  return JSON.stringify({
    paragraphs: expected.paragraphs.map((paragraph) => ({
      lineIndexes: [...paragraph.lineIndexes],
      text: paragraph.text,
    })),
  });
}

function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function jsonNames(directory: string): string[] {
  return readdirSync(directory)
    .filter((name) => name.endsWith(".json"))
    .sort();
}

const fixtureNames = jsonNames(fixtureDir);
const scanDetectNames = jsonNames(scanDetectDir);
const manifest = parseManifest(readJson(manifestPath));

describe("paragraphs oi-rules/1", () => {
  it("AC-70 records oi-rules/1 in the fixture manifest", () => {
    expect(manifest.rulesetVersion).toBe("oi-rules/1");
    expect(RULESET_VERSION).toBe(manifest.rulesetVersion);
  });

  it("AC-70 lists every scan-detect and paragraphs fixture in the manifest", () => {
    expect(fixtureNames.length).toBeGreaterThan(0);
    expect(Object.keys(manifest.expectedSha256).sort()).toEqual(
      [
        ...scanDetectNames.map((name) => `scan-detect/${name}`),
        ...fixtureNames.map((name) => `paragraphs/${name}`),
      ].sort(),
    );
  });

  for (const name of fixtureNames) {
    it(`AC-76 AC-70 matches expected paragraphs for ${name}`, () => {
      const fixture = parseFixture(readJson(path.join(fixtureDir, name)));
      const actual = segmentParagraphs(fixture.input);
      expect(actual).toEqual(fixture.expected);
      const digest = sha256Hex(canonicalExpected(fixture.expected));
      expect(digest).toBe(manifest.expectedSha256[`paragraphs/${name}`]);
    });
  }

  it("AC-76 keeps a hyphenated compound in the original sentence", () => {
    const actual = segmentParagraphs({
      columnWidth: 400,
      columnLeft: 72,
      lines: [
        {
          text: "The synthetic note keeps the k-",
          x: 72,
          y: 100,
          width: 392,
          height: 12,
        },
        {
          text: "dependent term inside one sentence.",
          x: 72,
          y: 116,
          width: 280,
          height: 12,
        },
      ],
    });
    expect(actual.paragraphs).toHaveLength(1);
    expect(actual.paragraphs[0]?.text).toBe(
      "The synthetic note keeps the k-dependent term inside one sentence.",
    );
    expect(actual.paragraphs[0]?.text.includes("k -dependent")).toBe(false);
  });
});
