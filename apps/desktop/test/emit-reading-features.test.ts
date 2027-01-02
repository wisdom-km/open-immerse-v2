import { spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

import { beforeAll, describe, expect, it } from "vitest";

const desktopRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const repoRoot = path.resolve(desktopRoot, "../..");
const emitScript = path.join(desktopRoot, "scripts/emit-reading-features.mjs");

describe("emit-reading-features", () => {
  let emitted: SpawnSyncReturns<string>;

  beforeAll(() => {
    emitted = spawnSync(process.execPath, [emitScript], {
      cwd: desktopRoot,
      encoding: "utf8",
    });
  }, 90_000);

  it("emits translation adapters that the desktop main process can load", () => {
    expectSuccess(emitted);
    expect(
      existsSync(
        path.join(repoRoot, "packages/features/translation/dist/index.js"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        path.join(repoRoot, "packages/features/parsing/dist/index.js"),
      ),
    ).toBe(true);
    expect(
      existsSync(path.join(repoRoot, "packages/providers/dist/index.js")),
    ).toBe(true);
    expect(
      existsSync(path.join(repoRoot, "packages/features/budget/dist/index.js")),
    ).toBe(true);
    expectSuccess(
      load(["packages/features/translation/dist/adapters/index.js"]),
    );
  }, 30_000);

  it("loads qa adapters after emit through workspace package names", () => {
    expectSuccess(emitted);
    expectSuccess(
      load([
        "packages/features/qa/dist/adapters/llm-chat-provider.js",
        "packages/features/qa/dist/application/snapshot.js",
      ]),
    );
  }, 30_000);

  it("loads every emitted entry that imports workspace packages", () => {
    expectSuccess(emitted);
    expectSuccess(
      load([
        "packages/features/qa/dist/index.js",
        "packages/features/qa/dist/adapters/index.js",
        "packages/features/term-extraction/dist/index.js",
        "packages/features/term-extraction/dist/adapters/index.js",
        "packages/features/notes/dist/adapters/notes-main.js",
        "packages/features/markdown/dist/adapters/markdown-main.js",
      ]),
    );
  }, 30_000);
});

function load(files: readonly string[]): SpawnSyncReturns<string> {
  const source = files
    .map((file) => {
      const href = pathToFileURL(path.join(repoRoot, file)).href;
      return `await import(${JSON.stringify(href)});`;
    })
    .join("\n");
  return spawnSync(process.execPath, ["--input-type=module", "-e", source], {
    cwd: desktopRoot,
    encoding: "utf8",
  });
}

function expectSuccess(result: SpawnSyncReturns<string>): void {
  const output = [result.error?.message, result.stdout, result.stderr]
    .filter(Boolean)
    .join("\n");
  expect(result.status, output).toBe(0);
}
