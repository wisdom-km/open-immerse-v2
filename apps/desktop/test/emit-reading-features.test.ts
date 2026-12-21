import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { expect, it } from "vitest";

const desktopRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const repoRoot = path.resolve(desktopRoot, "../..");
const emitScript = path.join(desktopRoot, "scripts/emit-reading-features.mjs");

it("emits translation and parsing dist that the desktop main process can load", () => {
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
});
