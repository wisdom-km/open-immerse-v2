import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { expect, it } from "vitest";

const repoRoot = path.resolve(".");
const probeName = "oi-check-format-ignore-probe.js";
const unformatted = "const x=1\n";
const prettierBin = path.resolve("node_modules/prettier/bin/prettier.cjs");
const outputDirectories = ["dist", "out", "release"] as const;

it(
  "passes check:format when an unformatted js file sits in ignored output directories",
  { timeout: 30_000 },
  () => {
    const emptyIgnore = mkdtempSync(path.join(tmpdir(), "oi-prettier-ignore-"));
    const ignorePath = path.join(emptyIgnore, "empty-ignore");
    writeFileSync(ignorePath, "");
    const probes = outputDirectories.map((directory) => placeProbe(directory));
    try {
      for (const probe of probes) {
        const info = spawnSync(
          process.execPath,
          [prettierBin, "--file-info", probe.file],
          { encoding: "utf8", cwd: repoRoot },
        );
        expect(info.status).toBe(0);
        expect(info.stdout).toContain('"ignored": true');

        const unignored = spawnSync(
          process.execPath,
          [prettierBin, "--check", "--ignore-path", ignorePath, probe.file],
          { encoding: "utf8", cwd: repoRoot },
        );
        expect(unignored.status).not.toBe(0);
      }

      const required = spawnSync(
        process.execPath,
        [path.resolve("tools/check-format/check.mjs")],
        { encoding: "utf8", cwd: repoRoot },
      );
      expect(required.status).toBe(0);
      expect(`${required.stdout}${required.stderr}`).not.toContain(probeName);
    } finally {
      for (const probe of probes) {
        rmSync(probe.file, { force: true });
        if (probe.createdDir) {
          rmSync(probe.dir, { recursive: true, force: true });
        }
      }
      rmSync(emptyIgnore, { recursive: true, force: true });
    }
  },
);

function placeProbe(directory: string): {
  readonly dir: string;
  readonly file: string;
  readonly createdDir: boolean;
} {
  const dir = path.join(repoRoot, directory);
  const createdDir = !existsSync(dir);
  const file = path.join(dir, probeName);
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, unformatted);
  return { dir, file, createdDir };
}
