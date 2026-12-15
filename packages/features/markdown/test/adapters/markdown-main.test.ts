import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { readSliceMigrations } from "@oi/platform-node";
import { expect, it } from "vitest";

import {
  createNodeFileWatcher,
  createNodeMdFileReader,
  createSingleFileAssetRegistrar,
  createSqliteMdRecentStore,
  markdownMigrationsDirectory,
  type FilePathLookup,
  type NodeMdFileReaderOptions,
} from "../../src/adapters/markdown-main.js";
import * as seam from "../../src/index.js";

const SEAM_EXPORT = {
  types: "./src/index.js",
  development: "./src/index.ts",
  default: "./dist/index.js",
};

const MAIN_EXPORT = {
  types: "./src/adapters/markdown-main.js",
  development: "./src/adapters/markdown-main.ts",
  default: "./dist/adapters/markdown-main.js",
};

it("exports the four adapter factories when the public entry is loaded", () => {
  const options: NodeMdFileReaderOptions = { maxBytes: 1 };
  const lookup: FilePathLookup = () => undefined;
  expect(typeof createNodeMdFileReader(options).readText).toBe("function");
  expect(typeof createNodeFileWatcher(lookup).watch).toBe("function");
  expect(typeof createSqliteMdRecentStore).toBe("function");
  expect(typeof createSingleFileAssetRegistrar().register).toBe("function");
});

it("publishes ./main when the package export map is read", () => {
  const manifest = readManifest();
  expect(exportEntry(manifest, ".")).toEqual(SEAM_EXPORT);
  expect(exportEntry(manifest, "./main")).toEqual(MAIN_EXPORT);
});

it("points the migration directory at migrations when the slice is read", () => {
  const directory = markdownMigrationsDirectory();
  const loaded = readSliceMigrations("markdown", directory);
  expect(fileURLToPath(new URL("../../migrations", import.meta.url))).toBe(
    directory,
  );
  expect(loaded.ok).toBe(true);
  if (!loaded.ok) {
    return;
  }
  expect(loaded.value.map((migration) => migration.id)).toEqual([
    "0001_md_recent.sql",
  ]);
});

it("omits adapter factories when the seam index is imported", () => {
  expect("createNodeMdFileReader" in seam).toBe(false);
  expect("createNodeFileWatcher" in seam).toBe(false);
  expect("createSqliteMdRecentStore" in seam).toBe(false);
  expect("createSingleFileAssetRegistrar" in seam).toBe(false);
  expect("markdownMigrationsDirectory" in seam).toBe(false);
});

function readManifest(): unknown {
  return JSON.parse(
    readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
  );
}

function exportEntry(
  manifest: unknown,
  key: "." | "./main",
): Record<string, string> | null {
  if (!isRecord(manifest) || !isRecord(manifest.exports)) {
    return null;
  }
  const entry = manifest.exports[key];
  if (!isRecord(entry)) {
    return null;
  }
  const types = entry.types;
  const development = entry.development;
  const fallback = entry.default;
  if (
    typeof types !== "string" ||
    typeof development !== "string" ||
    typeof fallback !== "string"
  ) {
    return null;
  }
  return { types, development, default: fallback };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
