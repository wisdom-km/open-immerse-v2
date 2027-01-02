import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
} from "node:fs";
import path from "node:path";
import { stdout } from "node:process";
import { fileURLToPath } from "node:url";

import { brandStagePackage } from "./brand-stage-package.mjs";
import { pnpmDeployCommand } from "./pnpm-deploy-command.mjs";
import { rewriteStageImports } from "./rewrite-stage-imports.mjs";
import { assertStageLayout, requiredRendererEntries } from "./stage-layout.mjs";

const desktop = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const repoRoot = path.resolve(desktop, "../..");
const stageRoot = path.join(desktop, "out", "stage");
const rendererSource = path.join(desktop, "src", "renderer");
const skipPackages = new Set(["desktop", "electron"]);

assertBuildArtifacts();
rmSync(stageRoot, { recursive: true, force: true });
mkdirSync(path.dirname(stageRoot), { recursive: true });
deployDesktop(stageRoot);
copyDist(stageRoot);
copyRenderer(stageRoot);
materializeNodeModules(stageRoot);
pruneStage(stageRoot);
brandStagePackage(stageRoot);
rewriteStageImports(stageRoot);
assertStageLayout(stageRoot, rendererSource);
stdout.write(`staged ${stageRoot}\n`);

function assertBuildArtifacts() {
  const required = [
    path.join(desktop, "dist", "main", "index.js"),
    path.join(desktop, "dist", "preload", "index.cjs"),
    ...requiredRendererEntries(rendererSource).map((name) =>
      path.join(rendererSource, name),
    ),
  ];
  const missing = required.filter((file) => !existsSync(file));
  if (missing.length > 0) {
    throw new Error(`build artifacts missing: ${missing.join(", ")}`);
  }
}

function deployDesktop(target) {
  const invocation = pnpmDeployCommand({ target });
  const result = spawnSync(invocation.command, invocation.args, {
    cwd: repoRoot,
    stdio: "inherit",
  });
  if (result.status !== 0) {
    throw new Error("pnpm deploy failed");
  }
}

function copyDist(target) {
  cpSync(path.join(desktop, "dist"), path.join(target, "dist"), {
    recursive: true,
  });
}

function copyRenderer(target) {
  const dest = path.join(target, "renderer");
  mkdirSync(dest, { recursive: true });
  for (const name of requiredRendererEntries(rendererSource)) {
    cpSync(path.join(rendererSource, name), path.join(dest, name), {
      recursive: true,
    });
  }
}

function materializeNodeModules(target) {
  const source = path.join(target, "node_modules");
  const dest = path.join(target, "node_modules.flat");
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  for (const [name, real] of collectPackages(source)) {
    const out = path.join(dest, name);
    mkdirSync(path.dirname(out), { recursive: true });
    cpSync(real, out, {
      recursive: true,
      dereference: true,
      filter: (file) => keepPackageFile(real, file),
    });
  }
  rmSync(source, { recursive: true, force: true });
  renameSync(dest, source);
}

function collectPackages(nodeModules) {
  const found = new Map();
  addPackagesFrom(nodeModules, found);
  const store = path.join(nodeModules, ".pnpm");
  if (!existsSync(store)) {
    return found;
  }
  for (const entry of readdirSync(store)) {
    addPackagesFrom(path.join(store, entry, "node_modules"), found);
  }
  return found;
}

function addPackagesFrom(directory, found) {
  if (!existsSync(directory)) {
    return;
  }
  for (const name of readdirSync(directory)) {
    if (name.startsWith(".")) {
      continue;
    }
    const full = path.join(directory, name);
    if (name.startsWith("@")) {
      addScopedPackages(full, name, found);
      continue;
    }
    rememberPackage(name, full, found);
  }
}

function addScopedPackages(directory, scope, found) {
  if (!existsSync(directory)) {
    return;
  }
  for (const name of readdirSync(directory)) {
    rememberPackage(`${scope}/${name}`, path.join(directory, name), found);
  }
}

function rememberPackage(name, full, found) {
  if (skipPackages.has(name) || found.has(name) || !existsSync(full)) {
    return;
  }
  found.set(name, realpathSync(full));
}

function keepPackageFile(packageRoot, file) {
  const relative = path.relative(packageRoot, file);
  if (relative.length === 0) {
    return true;
  }
  return !relative.split(path.sep).includes("node_modules");
}

function pruneStage(target) {
  for (const name of [
    "apps",
    "e2e",
    "native-windows",
    "scripts",
    "src",
    "test",
    "electron-builder.yml",
    "playwright.config.ts",
    "tsconfig.main.json",
    "tsconfig.preload.json",
  ]) {
    rmSync(path.join(target, name), { recursive: true, force: true });
  }
}
