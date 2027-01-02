import path from "node:path";
import { argv, stdout } from "node:process";
import { fileURLToPath } from "node:url";

import { FuseState, FuseV1Options, getCurrentFuseWire } from "@electron/fuses";

import { findPackagedApp } from "./find-packaged-app.mjs";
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
