import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const replacements = Object.freeze([
  ["../../../../providers/dist/index.js", "@oi/providers"],
  ["../../../../providers/src/index.js", "@oi/providers"],
  ["../../../markdown/dist/index.js", "@oi/feature-markdown"],
  ["../../../markdown/src/index.js", "@oi/feature-markdown"],
]);

export function rewriteStageImports(stageRoot) {
  for (const file of stageJsFiles(stageRoot)) {
    rewriteFile(file);
  }
}

export function stageJsFiles(stageRoot) {
  return [...listJs(path.join(stageRoot, "dist")), ...oiDistJsFiles(stageRoot)];
}

function oiDistJsFiles(stageRoot) {
  const modules = path.join(stageRoot, "node_modules", "@oi");
  const found = [];
  for (const name of listDirs(modules)) {
    found.push(...listJs(path.join(modules, name, "dist")));
  }
  return found;
}

function rewriteFile(file) {
  const source = readFileSync(file, "utf8");
  const next = rewriteSource(source);
  if (next !== source) {
    writeFileSync(file, next);
  }
}

export function rewriteSource(source) {
  let next = source;
  for (const [from, to] of replacements) {
    next = next.replaceAll(`"${from}"`, `"${to}"`);
    next = next.replaceAll(`'${from}'`, `'${to}'`);
  }
  return next;
}

function listJs(directory) {
  return listBySuffix(directory, ".js");
}

function listDirs(directory) {
  try {
    return readdirSync(directory, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch {
    return [];
  }
}

function listBySuffix(directory, suffix) {
  const found = [];
  let entries;
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    const next = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      found.push(...listBySuffix(next, suffix));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(suffix)) {
      found.push(next);
    }
  }
  return found;
}
