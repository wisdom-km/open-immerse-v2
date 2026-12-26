import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { argv } from "node:process";

// Sandboxed preload cannot require a sibling file. Inline the generated module
// and any other compiled sibling the entry still requires.
const directory = argv[2] ?? "dist/preload";
const from = `${directory}/index.js`;
const to = `${directory}/index.cjs`;
const generated = readFileSync(`${directory}/oi.generated.js`, "utf8");
const vaultPath = `${directory}/page-image-vault.js`;
const vault = existsSync(vaultPath) ? readFileSync(vaultPath, "utf8") : null;
const bundled = bundlePreload(readFileSync(from, "utf8"), generated, vault);
if (existsSync(to)) {
  unlinkSync(to);
}
writeFileSync(to, bundled);
unlinkSync(from);

function bundlePreload(indexSource, generatedSource, vaultSource) {
  const withGenerated = inlineRequire(
    indexSource,
    "./oi.generated.js",
    generatedSource,
    "preload bundle is missing oi.generated.js",
  );
  const withVault = inlineOptional(
    withGenerated,
    "./page-image-vault.js",
    vaultSource,
    "preload bundle is missing page-image-vault.js",
  );
  if (/require\((["'])\.\//.test(withVault)) {
    throw new Error("preload bundle still requires a sibling file");
  }
  return withVault;
}

function inlineOptional(indexSource, specifier, source, missing) {
  if (!requiresSpecifier(indexSource, specifier)) {
    return indexSource;
  }
  if (source === null) {
    throw new Error(missing);
  }
  return inlineRequire(indexSource, specifier, source, missing);
}

function inlineRequire(indexSource, specifier, source, missing) {
  if (!requiresSpecifier(indexSource, specifier)) {
    throw new Error(missing);
  }
  const pattern = requirePattern(specifier);
  const inlined = `(() => {\nconst exports = {};\n${source}\nreturn exports;\n})()`;
  return indexSource.replace(pattern, () => inlined);
}

function requiresSpecifier(indexSource, specifier) {
  return requirePattern(specifier).test(indexSource);
}

function requirePattern(specifier) {
  const escaped = specifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`require\\((["'])${escaped}\\1\\)`, "g");
}
