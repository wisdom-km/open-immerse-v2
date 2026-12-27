import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { argv } from "node:process";

// Sandboxed preload cannot require a sibling file. Inline every relative
// require so dist/preload/index.cjs is a single file.
const directory = argv[2] ?? "dist/preload";
const from = `${directory}/index.js`;
const to = `${directory}/index.cjs`;
const bundled = bundlePreload(directory, readFileSync(from, "utf8"));
if (!requiresSpecifier(readFileSync(from, "utf8"), "./oi.generated.js")) {
  throw new Error("preload bundle is missing oi.generated.js");
}
if (existsSync(to)) {
  unlinkSync(to);
}
writeFileSync(to, bundled);
unlinkSync(from);

function bundlePreload(root, indexSource) {
  let current = indexSource;
  const loaded = new Map();
  for (let step = 0; step < 32; step += 1) {
    const specifiers = relativeRequires(current);
    if (specifiers.length === 0) {
      return current;
    }
    for (const specifier of specifiers) {
      current = inlineSpecifier(root, current, specifier, loaded);
    }
  }
  throw new Error("preload bundle still requires a sibling file");
}

function inlineSpecifier(root, source, specifier, loaded) {
  const file = siblingFile(root, specifier);
  const body = loaded.get(specifier) ?? readSibling(file, specifier);
  loaded.set(specifier, body);
  const pattern = requirePattern(specifier);
  const inlined = `(() => {\nconst exports = {};\n${body}\nreturn exports;\n})()`;
  return source.replace(pattern, () => inlined);
}

function readSibling(file, specifier) {
  if (!existsSync(file)) {
    throw new Error(`preload bundle is missing ${specifier}`);
  }
  return readFileSync(file, "utf8");
}

function siblingFile(root, specifier) {
  if (!specifier.startsWith("./") || specifier.includes("..")) {
    throw new Error("preload bundle relative require is not a sibling");
  }
  return path.join(root, specifier.slice(2));
}

function relativeRequires(source) {
  const found = [];
  const pattern = /require\((["'])(\.\.?\/[^"']+)\1\)/g;
  for (const match of source.matchAll(pattern)) {
    const specifier = match[2];
    if (specifier !== undefined && !found.includes(specifier)) {
      found.push(specifier);
    }
  }
  return found;
}

function requiresSpecifier(indexSource, specifier) {
  return requirePattern(specifier).test(indexSource);
}

function requirePattern(specifier) {
  const escaped = specifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`require\\((["'])${escaped}\\1\\)`, "g");
}
