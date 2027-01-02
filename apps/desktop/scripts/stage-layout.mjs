import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { assertStageEsmImports } from "./stage-esm-check.mjs";

export const generatedRendererFiles = Object.freeze([
  "index.html",
  "main.js",
  "main.css",
  "katex.min.css",
  "pdf.worker.js",
  "openjpeg_nowasm_fallback.js",
  "jbig2_nowasm_fallback.js",
]);

export function staticRendererCss(rendererDir) {
  return readdirSync(rendererDir)
    .filter((name) => name.endsWith(".css"))
    .sort();
}

export function requiredRendererEntries(rendererDir) {
  return [
    ...generatedRendererFiles,
    ...staticRendererCss(rendererDir),
    "fonts",
  ];
}

export function missingPaths(root, relativePaths) {
  return relativePaths.filter((relative) => {
    return !existsSync(path.join(root, relative));
  });
}

export function assertStageLayout(stageRoot, rendererSource) {
  const missing = [
    ...missingPaths(stageRoot, [
      "package.json",
      "dist/main/index.js",
      "dist/preload/index.cjs",
      "renderer",
      "node_modules/pdfjs-dist/standard_fonts",
    ]),
    ...missingPaths(
      path.join(stageRoot, "renderer"),
      requiredRendererEntries(rendererSource),
    ).map((name) => `renderer/${name}`),
  ];
  const migrations = missingMigrationFiles(stageRoot);
  if (missing.length > 0 || migrations.length > 0) {
    throw new Error(
      `stage layout missing: ${[...missing, ...migrations].join(", ")}`,
    );
  }
  assertStageEsmImports(stageRoot);
}

function missingMigrationFiles(stageRoot) {
  const modules = path.join(stageRoot, "node_modules", "@oi");
  if (!existsSync(modules)) {
    return ["node_modules/@oi"];
  }
  const missing = [];
  for (const name of readdirSync(modules)) {
    const migrations = path.join(modules, name, "migrations");
    if (!existsSync(migrations)) {
      continue;
    }
    const sql = readdirSync(migrations).filter((file) => file.endsWith(".sql"));
    if (sql.length === 0) {
      missing.push(`node_modules/@oi/${name}/migrations/*.sql`);
    }
  }
  return missing;
}
