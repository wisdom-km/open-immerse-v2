import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

import { expect, it } from "vitest";

const desktopRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const repoRoot = path.resolve(desktopRoot, "../..");
const emitScript = path.join(desktopRoot, "scripts/emit-reading-features.mjs");

it("emits translation adapters that the desktop main process can load", () => {
  const result = spawnSync(process.execPath, [emitScript], {
    cwd: desktopRoot,
    encoding: "utf8",
  });
  expect(result.status).toBe(0);
  expect(
    existsSync(
      path.join(repoRoot, "packages/features/translation/dist/index.js"),
    ),
  ).toBe(true);
  expect(
    existsSync(path.join(repoRoot, "packages/features/parsing/dist/index.js")),
  ).toBe(true);
  expect(
    existsSync(path.join(repoRoot, "packages/providers/dist/index.js")),
  ).toBe(true);
  expect(
    existsSync(path.join(repoRoot, "packages/features/budget/dist/index.js")),
  ).toBe(true);
  const adapters = pathToFileURL(
    path.join(repoRoot, "packages/features/translation/dist/adapters/index.js"),
  ).href;
  const loaded = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `await import(${JSON.stringify(adapters)})`],
    { cwd: desktopRoot, encoding: "utf8" },
  );
  expect(loaded.status).toBe(0);
}, 90_000);

it("loads qa adapters after emit through workspace package names", () => {
  const result = spawnSync(process.execPath, [emitScript], {
    cwd: desktopRoot,
    encoding: "utf8",
  });
  expect(result.status).toBe(0);
  const adapter = pathToFileURL(
    path.join(
      repoRoot,
      "packages/features/qa/dist/adapters/llm-chat-provider.js",
    ),
  ).href;
  const snapshot = pathToFileURL(
    path.join(repoRoot, "packages/features/qa/dist/application/snapshot.js"),
  ).href;
  const loaded = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `await import(${JSON.stringify(adapter)}); await import(${JSON.stringify(snapshot)});`,
    ],
    { cwd: desktopRoot, encoding: "utf8" },
  );
  expect(loaded.status).toBe(0);
}, 90_000);
