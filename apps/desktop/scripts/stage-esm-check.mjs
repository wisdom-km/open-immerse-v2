import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { stageJsFiles } from "./rewrite-stage-imports.mjs";

const importPattern =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g;

export function assertStageEsmImports(stageRoot) {
  const failures = [];
  for (const file of stageJsFiles(stageRoot)) {
    failures.push(...fileImportFailures(stageRoot, file));
  }
  if (failures.length > 0) {
    throw new Error(`stage ESM imports failed: ${failures.join("; ")}`);
  }
}

function fileImportFailures(stageRoot, file) {
  const source = readFileSync(file, "utf8");
  const failures = [];
  for (const specifier of importSpecifiers(source)) {
    const failure = specifierFailure(stageRoot, file, specifier);
    if (failure !== undefined) {
      failures.push(failure);
    }
  }
  return failures;
}

export function importSpecifiers(source) {
  const found = [];
  for (const match of source.matchAll(importPattern)) {
    if (match[1] !== undefined) {
      found.push(match[1]);
    }
  }
  return found;
}

function specifierFailure(stageRoot, file, specifier) {
  if (specifier.startsWith("node:") || specifier.startsWith("electron")) {
    return undefined;
  }
  if (specifier.startsWith(".")) {
    return relativeFailure(stageRoot, file, specifier);
  }
  if (specifier.startsWith("@oi/")) {
    return oiPackageFailure(stageRoot, specifier);
  }
  return undefined;
}

function relativeFailure(stageRoot, file, specifier) {
  const resolved = path.resolve(path.dirname(file), specifier);
  const packageRoot = owningPackageRoot(stageRoot, file);
  if (!isInside(packageRoot, resolved) || !isInside(stageRoot, resolved)) {
    return `${rel(stageRoot, file)} escapes via ${specifier}`;
  }
  if (!existsSync(resolved)) {
    return `${rel(stageRoot, file)} missing ${specifier}`;
  }
  return undefined;
}

function oiPackageFailure(stageRoot, specifier) {
  const parsed = parseOiSpecifier(specifier);
  if (parsed === undefined) {
    return `invalid package import ${specifier}`;
  }
  const packageRoot = path.join(
    stageRoot,
    "node_modules",
    "@oi",
    parsed.folder,
  );
  const manifest = path.join(packageRoot, "package.json");
  if (!existsSync(manifest)) {
    return `missing package.json for ${specifier}`;
  }
  const entry = resolveOiEntry(packageRoot, parsed.subpath);
  if (entry === undefined || !existsSync(entry)) {
    return `missing entry for ${specifier}`;
  }
  return undefined;
}

function parseOiSpecifier(specifier) {
  const parts = specifier.split("/");
  if (parts.length < 2 || parts[0] !== "@oi" || parts[1] === "") {
    return undefined;
  }
  return {
    folder: parts[1],
    subpath: parts.length === 2 ? "." : `./${parts.slice(2).join("/")}`,
  };
}

function resolveOiEntry(packageRoot, subpath) {
  const manifest = JSON.parse(
    readFileSync(path.join(packageRoot, "package.json"), "utf8"),
  );
  const exported = exportTarget(manifest.exports, subpath);
  if (typeof exported === "string") {
    return path.join(packageRoot, exported);
  }
  if (subpath === "." && typeof manifest.main === "string") {
    return path.join(packageRoot, manifest.main);
  }
  return undefined;
}

function exportTarget(exportsField, subpath) {
  if (typeof exportsField === "string") {
    return subpath === "." ? exportsField : undefined;
  }
  if (exportsField === null || typeof exportsField !== "object") {
    return undefined;
  }
  const value = exportsField[subpath];
  if (typeof value === "string") {
    return value;
  }
  if (value !== null && typeof value === "object") {
    if (typeof value.default === "string") {
      return value.default;
    }
    if (typeof value.import === "string") {
      return value.import;
    }
  }
  return undefined;
}

function owningPackageRoot(stageRoot, file) {
  const relative = path.relative(stageRoot, file);
  const parts = relative.split(path.sep);
  if (parts[0] === "node_modules" && parts[1] === "@oi" && parts[2]) {
    return path.join(stageRoot, "node_modules", "@oi", parts[2]);
  }
  return stageRoot;
}

function isInside(root, target) {
  const relative = path.relative(root, target);
  return (
    relative === "" ||
    (!relative.startsWith("..") && !path.isAbsolute(relative))
  );
}

function rel(stageRoot, file) {
  return path.relative(stageRoot, file);
}
