import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  detectScan,
  RULESET_VERSION,
  type PageTextLayer,
  type ScanDetectFeatures,
} from "../../src/index.js";

const TEXT_LAYERS: readonly PageTextLayer[] = ["trusted", "untrusted", "none"];
const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../../",
);
const fixtureDir = path.join(repoRoot, "fixtures/parsing-rules/scan-detect");
const manifestPath = path.join(
  repoRoot,
  "fixtures/parsing-rules/manifest.json",
);

type ScanDetectFixture = Readonly<{
  features: ScanDetectFeatures;
  expected: Readonly<{ textLayer: PageTextLayer }>;
}>;

type ParsingRulesManifest = Readonly<{
  rulesetVersion: string;
  expectedSha256: Readonly<Record<string, string>>;
}>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPageTextLayer(value: unknown): value is PageTextLayer {
  return value === "trusted" || value === "untrusted" || value === "none";
}

function readJson(filePath: string): unknown {
  return JSON.parse(readFileSync(filePath, "utf8")) as unknown;
}

function parseFeatures(value: unknown): ScanDetectFeatures {
  if (!isRecord(value)) {
    throw new Error("fixture features must be an object");
  }
  const charCount = value["charCount"];
  const visibleCharRatio = value["visibleCharRatio"];
  const invisibleTextRatio = value["invisibleTextRatio"];
  const largeImageCoverage = value["largeImageCoverage"];
  const charInImageRatio = value["charInImageRatio"];
  if (
    typeof charCount !== "number" ||
    typeof visibleCharRatio !== "number" ||
    typeof invisibleTextRatio !== "number" ||
    typeof largeImageCoverage !== "number" ||
    typeof charInImageRatio !== "number"
  ) {
    throw new Error("fixture features must be numeric");
  }
  return {
    charCount,
    visibleCharRatio,
    invisibleTextRatio,
    largeImageCoverage,
    charInImageRatio,
  };
}

function parseFixture(value: unknown): ScanDetectFixture {
  if (!isRecord(value) || !isRecord(value["expected"])) {
    throw new Error("fixture must contain features and expected");
  }
  const textLayer = value["expected"]["textLayer"];
  if (!isPageTextLayer(textLayer)) {
    throw new Error("expected.textLayer must be one of the three states");
  }
  return {
    features: parseFeatures(value["features"]),
    expected: { textLayer },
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

function canonicalExpected(expected: ScanDetectFixture["expected"]): string {
  return JSON.stringify({ textLayer: expected.textLayer });
}

function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

const fixtureNames = readdirSync(fixtureDir)
  .filter((name) => name.endsWith(".json"))
  .sort();
const manifest = parseManifest(readJson(manifestPath));

describe("scan-detect oi-rules/1", () => {
  it("AC-70 records oi-rules/1 in the fixture manifest", () => {
    expect(manifest.rulesetVersion).toBe("oi-rules/1");
    expect(RULESET_VERSION).toBe(manifest.rulesetVersion);
  });

  it("AC-70 lists every scan-detect fixture in the manifest", () => {
    expect(fixtureNames.length).toBeGreaterThan(0);
    expect(
      Object.keys(manifest.expectedSha256)
        .filter((key) => key.startsWith("scan-detect/"))
        .sort(),
    ).toEqual(fixtureNames.map((name) => `scan-detect/${name}`));
  });

  for (const name of fixtureNames) {
    it(`AC-75 AC-70 matches expected textLayer for ${name}`, () => {
      const fixture = parseFixture(readJson(path.join(fixtureDir, name)));
      const actual = detectScan(fixture.features);
      expect(TEXT_LAYERS).toContain(actual);
      expect(actual).toBe(fixture.expected.textLayer);
      expect({ textLayer: actual }).toEqual(fixture.expected);
      const digest = sha256Hex(canonicalExpected(fixture.expected));
      expect(digest).toBe(manifest.expectedSha256[`scan-detect/${name}`]);
    });
  }
});
