import { expect, expectTypeOf, it } from "vitest";

import { ipcRegistry } from "../src/main/ipc/registry.generated.js";
import { createOi } from "../src/preload/oi.generated.js";

const hidden = ["settings.answerEgressConsent"] as const;

const exposed = [
  "diagnostics.clearDebugLogs",
  "diagnostics.exportPack",
  "diagnostics.getState",
  "diagnostics.revealLogs",
  "diagnostics.setDebugMode",
  "ingest.openDocument",
  "library.bindReadingAsset",
  "library.getProgressPage",
  "library.import",
  "library.importDropped",
  "library.list",
  "library.relocate",
  "library.revokeReadingAsset",
  "library.setProgressPage",
  "markdown.close",
  "markdown.getCapabilities",
  "markdown.listRecent",
  "markdown.onFileEvent",
  "markdown.openExternal",
  "markdown.openFile",
  "markdown.openFileDropped",
  "markdown.readFile",
  "markdown.removeRecent",
  "markdown.revealInFolder",
  "markdown.revealRecentInFolder",
  "parsing.getParseCapabilities",
  "settings.getParseServiceStatus",
  "settings.saveParseService",
  "shell.reportViewMenu",
] as const;

it("keeps internal commands off the registry and the preload object", () => {
  const channels = ipcRegistry.map((entry) => entry.channel);
  const keys = keyPaths(preload());
  expect(keys).toEqual([...exposed]);
  for (const channel of hidden) {
    expect(channels).not.toContain(channel);
    expect(keys).not.toContain(channel);
  }
});

it("types the window and the preload return as the same exposed commands", () => {
  expectTypeOf<keyof Window["oi"]>().toEqualTypeOf<
    | "diagnostics"
    | "ingest"
    | "library"
    | "markdown"
    | "parsing"
    | "settings"
    | "shell"
  >();
  expectTypeOf<keyof Window["oi"]["diagnostics"]>().toEqualTypeOf<
    "clearDebugLogs" | "exportPack" | "getState" | "revealLogs" | "setDebugMode"
  >();
  expectTypeOf<keyof Window["oi"]["library"]>().toEqualTypeOf<ExposedName>();
  expectTypeOf<keyof Window["oi"]["ingest"]>().toEqualTypeOf<"openDocument">();
  expectTypeOf<keyof Window["oi"]["markdown"]>().toEqualTypeOf<
    | "close"
    | "getCapabilities"
    | "listRecent"
    | "onFileEvent"
    | "openExternal"
    | "openFile"
    | "openFileDropped"
    | "readFile"
    | "removeRecent"
    | "revealInFolder"
    | "revealRecentInFolder"
  >();
  expectTypeOf<
    keyof Window["oi"]["parsing"]
  >().toEqualTypeOf<"getParseCapabilities">();
  expectTypeOf<keyof Window["oi"]["settings"]>().toEqualTypeOf<
    "getParseServiceStatus" | "saveParseService"
  >();
  expectTypeOf<keyof Window["oi"]["shell"]>().toEqualTypeOf<"reportViewMenu">();
  expectTypeOf<PreloadName>().toEqualTypeOf<ExposedName>();
  expectTypeOf<PreloadIngest>().toEqualTypeOf<"openDocument">();
  expectTypeOf<PreloadShell>().toEqualTypeOf<"reportViewMenu">();
});

type ExposedName =
  | "bindReadingAsset"
  | "getProgressPage"
  | "import"
  | "importDropped"
  | "list"
  | "relocate"
  | "revokeReadingAsset"
  | "setProgressPage";

type PreloadName = keyof ReturnType<typeof createOi>["library"];

type PreloadIngest = keyof ReturnType<typeof createOi>["ingest"];

type PreloadShell = keyof ReturnType<typeof createOi>["shell"];

function preload(): unknown {
  return createOi({
    invoke: () => Promise.resolve(undefined),
    invokeDropped: () => Promise.resolve(undefined),
    subscribe: () => () => undefined,
  });
}

function keyPaths(value: unknown, prefix = ""): readonly string[] {
  if (typeof value === "function") {
    return prefix === "" ? [] : [prefix];
  }
  if (typeof value !== "object" || value === null) {
    return [];
  }
  const paths: string[] = [];
  for (const key of Object.keys(value).sort()) {
    const next = prefix === "" ? key : `${prefix}.${key}`;
    paths.push(...keyPaths(record(value)[key], next));
  }
  return paths;
}

function record(value: object): Record<string, unknown> {
  return value as Record<string, unknown>;
}
