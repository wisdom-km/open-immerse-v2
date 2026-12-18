import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { readSliceMigrations } from "@oi/platform-node";
import { expect, it } from "vitest";

import * as main from "../../src/adapters/markdown-main.js";
import * as sessions from "../../src/application/open-sessions.js";
import * as closeFile from "../../src/application/use-cases/close.js";
import * as capabilities from "../../src/application/use-cases/get-capabilities.js";
import * as recent from "../../src/application/use-cases/list-recent.js";
import * as openFile from "../../src/application/use-cases/open-file.js";
import * as readFile from "../../src/application/use-cases/read-file.js";
import * as removeRecent from "../../src/application/use-cases/remove-recent.js";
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

const MAIN_VALUES = [
  "createClose",
  "createGetCapabilities",
  "createListRecent",
  "createNodeFileWatcher",
  "createNodeMdFileReader",
  "createOpenFile",
  "createOpenSessions",
  "createReadFile",
  "createRemoveRecent",
  "createSingleFileAssetRegistrar",
  "createSqliteMdRecentStore",
  "markdownMigrationsDirectory",
] as const;

type HostAssembly = [
  main.AssetRegistrar,
  main.CloseFile,
  main.CloseFileInput,
  main.Delay,
  main.FileWatcher,
  main.GetCapabilities,
  main.ListRecent,
  main.LoadedMarkdown,
  main.MdFileReader,
  main.MdFileSnapshot,
  main.MdReadSignal,
  main.OpenFile,
  main.OpenFileDeps,
  main.OpenFileInput,
  main.OpenedMarkdownFile,
  main.OpenSessions,
  main.PathPick,
  main.PathPicker,
  main.ReadFile,
  main.ReadFileDeps,
  main.ReadFileInput,
  main.RecentItem,
  main.RecentPresence,
  main.RecentRecord,
  main.RecentStore,
  main.RemoveRecent,
];

it("exports the four adapter factories when the public entry is loaded", () => {
  const options: main.NodeMdFileReaderOptions = { maxBytes: 1 };
  const lookup: main.FilePathLookup = () => undefined;
  expect(typeof main.createNodeMdFileReader(options).readText).toBe("function");
  expect(typeof main.createNodeFileWatcher(lookup).watch).toBe("function");
  expect(typeof main.createSqliteMdRecentStore).toBe("function");
  expect(typeof main.createSingleFileAssetRegistrar().register).toBe(
    "function",
  );
});

it("exports the seven use-case factories when the main entry is loaded", () => {
  expect(Object.keys(main).sort()).toEqual([...MAIN_VALUES]);
  expect(main.createOpenFile).toBe(openFile.createOpenFile);
  expect(main.createReadFile).toBe(readFile.createReadFile);
  expect(main.createRemoveRecent).toBe(removeRecent.createRemoveRecent);
  expect(main.createListRecent).toBe(recent.createListRecent);
  expect(main.createClose).toBe(closeFile.createClose);
  expect(main.createGetCapabilities).toBe(capabilities.createGetCapabilities);
  expect(main.createOpenSessions).toBe(sessions.createOpenSessions);
  expect(main.createGetCapabilities()()).toEqual({
    ok: true,
    value: { canWrite: false },
  });
});

it("exposes host assembly types when the main entry type is read", () => {
  const marker: HostAssembly | null = null;
  expect(marker).toBeNull();
});

it("omits domain types when the main entry type is read", () => {
  // @ts-expect-error 主入口不转出 domain 符号 MdFileFailure
  const failure: main.MdFileFailure = null as never;
  // @ts-expect-error 主入口不转出 domain 符号 MdFileCode
  const code: main.MdFileCode = null as never;
  // @ts-expect-error 主入口不转出 domain 符号 FormulaBudget
  const budget: main.FormulaBudget = null as never;
  // @ts-expect-error 主入口不转出 domain 符号 ExtractedMath
  const math: main.ExtractedMath = null as never;
  expect(failure ?? code ?? budget ?? math).toBeNull();
});

it("publishes ./main when the package export map is read", () => {
  const manifest = readManifest();
  expect(exportKeys(manifest)).toEqual([".", "./main", "./ui"]);
  expect(exportEntry(manifest, ".")).toEqual(SEAM_EXPORT);
  expect(exportEntry(manifest, "./main")).toEqual(MAIN_EXPORT);
});

it("points the migration directory at migrations when the slice is read", () => {
  const directory = main.markdownMigrationsDirectory();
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

function exportKeys(manifest: unknown): string[] | null {
  if (!isRecord(manifest) || !isRecord(manifest.exports)) {
    return null;
  }
  return Object.keys(manifest.exports).sort();
}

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
