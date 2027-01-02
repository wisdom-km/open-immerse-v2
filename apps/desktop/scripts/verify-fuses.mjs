import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { argv, stdout } from "node:process";
import { fileURLToPath } from "node:url";

import { FuseState, FuseV1Options, getCurrentFuseWire } from "@electron/fuses";

import { architectureFuses } from "./fuses-config.mjs";

const desktop = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const repoRoot = path.resolve(desktop, "../..");
const appPath = resolveAppPath(readAppArg(argv.slice(2)));
const wire = await getCurrentFuseWire(appPath);
const failures = [];

stdout.write(`Fuses for ${appPath}\n`);
for (const [name, expected] of Object.entries(architectureFuses)) {
  const index = FuseV1Options[name];
  const actual = wire[index] === FuseState.ENABLE;
  const mark = actual === expected ? "ok" : "MISMATCH";
  stdout.write(
    `  ${name}: expected ${String(expected)}, read ${String(actual)} [${mark}]\n`,
  );
  if (actual !== expected) {
    failures.push(name);
  }
}

if (failures.length > 0) {
  throw new Error(`fuse mismatch: ${failures.join(", ")}`);
}
stdout.write("ARCHITECTURE §9 fuses match\n");

function readAppArg(args) {
  const flag = args.indexOf("--app");
  if (flag !== -1) {
    return args[flag + 1];
  }
  return args[0];
}

function resolveAppPath(explicit) {
  if (explicit !== undefined && explicit.length > 0) {
    return path.resolve(explicit);
  }
  const found = findPackagedApp(path.join(repoRoot, "release"));
  if (found === undefined) {
    throw new Error("no packaged app found under release/; pass --app path");
  }
  return found;
}

function findPackagedApp(releaseRoot) {
  if (!existsSync(releaseRoot)) {
    return undefined;
  }
  const candidates = [];
  walk(releaseRoot, candidates);
  return candidates[0];
}

function walk(directory, candidates) {
  for (const name of readdirSync(directory)) {
    const current = path.join(directory, name);
    const stat = statSync(current);
    if (stat.isDirectory() && name.endsWith(".app")) {
      candidates.push(current);
      continue;
    }
    if (stat.isDirectory()) {
      walk(current, candidates);
      continue;
    }
    if (isPackagedBinary(current, name)) {
      candidates.push(current);
    }
  }
}

function isPackagedBinary(file, name) {
  if (name.endsWith(".exe")) {
    return true;
  }
  if (name !== "open-immerse" && name !== "desktop") {
    return false;
  }
  return file.includes(`${path.sep}linux-unpacked${path.sep}`);
}
