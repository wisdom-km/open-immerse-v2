import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const desktopRoot = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(desktopRoot, "../../..");
const tscJs = path.join(repoRoot, "node_modules/typescript/bin/tsc");

emitFeature("translation");
emitFeature("parsing");

function emitFeature(name) {
  const srcRoot = path.join(repoRoot, "packages/features", name, "src");
  const files = listTs(srcRoot).filter(
    (file) => !file.includes(`${path.sep}testing${path.sep}`),
  );
  if (files.length === 0) {
    fail(`no TypeScript sources for ${name}`);
  }
  if (!existsSync(tscJs)) {
    fail(`missing TypeScript compiler at ${tscJs}`);
  }
  const staging = path.join(tmpdir(), `oi-emit-${name}-${String(process.pid)}`);
  rmSync(staging, { recursive: true, force: true });
  mkdirSync(staging, { recursive: true });
  const result = spawnSync(
    process.execPath,
    [
      tscJs,
      "--strict",
      "--noUncheckedIndexedAccess",
      "--exactOptionalPropertyTypes",
      "--noImplicitOverride",
      "--noFallthroughCasesInSwitch",
      "--useUnknownInCatchVariables",
      "--verbatimModuleSyntax",
      "--module",
      "nodenext",
      "--moduleResolution",
      "nodenext",
      "--target",
      "ES2023",
      "--lib",
      "ES2023",
      "--skipLibCheck",
      "--isolatedModules",
      "--ignoreConfig",
      "--types",
      "node",
      "--outDir",
      staging,
      "--rootDir",
      repoRoot,
      ...files,
    ],
    { cwd: repoRoot, stdio: "inherit" },
  );
  if (result.error !== undefined) {
    rmSync(staging, { recursive: true, force: true });
    fail(result.error.message);
  }
  if ((result.status ?? 1) !== 0) {
    rmSync(staging, { recursive: true, force: true });
    process.exit(result.status === null ? 1 : result.status);
  }
  const emitted = path.join(staging, "packages/features", name, "src");
  const dist = path.join(repoRoot, "packages/features", name, "dist");
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });
  cpSync(emitted, dist, { recursive: true });
  rmSync(staging, { recursive: true, force: true });
}

function listTs(directory) {
  const found = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const next = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      found.push(...listTs(next));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(".ts")) {
      found.push(next);
    }
  }
  return found;
}

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}
