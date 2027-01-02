import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const desktopRoot = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(desktopRoot, "../../..");
const tscJs = path.join(repoRoot, "node_modules/typescript/bin/tsc");
const providersSrcImport = "../../../../providers/src/index.js";
const providersDistImport = "../../../../providers/dist/index.js";
const providersPackageImport = "@oi/providers";
const markdownPackageImport = "@oi/feature-markdown";

// 下面 emit 的产物经 @oi/* 加载这些包的 dist。单独运行本脚本时它们可能还没构建。
// 用各包自己的 tsconfig.build.json，产物与 desktop build 一致（含 testing/）。
for (const dependency of [
  "packages/kernel",
  "packages/contracts",
  "packages/platform-node",
  "packages/features/markdown",
]) {
  buildDependency(dependency);
}
emitTree({
  srcRoot: path.join(repoRoot, "packages/providers/src"),
  dist: path.join(repoRoot, "packages/providers/dist"),
  emittedFromSrc: path.join("packages/providers/src"),
  label: "providers",
});
emitTree({
  srcRoot: path.join(repoRoot, "packages/features/translation/src"),
  dist: path.join(repoRoot, "packages/features/translation/dist"),
  emittedFromSrc: path.join("packages/features/translation/src"),
  label: "translation",
});
emitTree({
  srcRoot: path.join(repoRoot, "packages/features/parsing/src"),
  dist: path.join(repoRoot, "packages/features/parsing/dist"),
  emittedFromSrc: path.join("packages/features/parsing/src"),
  label: "parsing",
});
emitTree({
  srcRoot: path.join(repoRoot, "packages/features/document/src"),
  dist: path.join(repoRoot, "packages/features/document/dist"),
  emittedFromSrc: path.join("packages/features/document/src"),
  label: "document",
});
emitTree({
  srcRoot: path.join(repoRoot, "packages/features/budget/src"),
  dist: path.join(repoRoot, "packages/features/budget/dist"),
  emittedFromSrc: path.join("packages/features/budget/src"),
  label: "budget",
});
emitTree({
  srcRoot: path.join(repoRoot, "packages/features/term-extraction/src"),
  dist: path.join(repoRoot, "packages/features/term-extraction/dist"),
  emittedFromSrc: path.join("packages/features/term-extraction/src"),
  label: "term-extraction",
});
emitTree({
  srcRoot: path.join(repoRoot, "packages/features/notes/src"),
  dist: path.join(repoRoot, "packages/features/notes/dist"),
  emittedFromSrc: path.join("packages/features/notes/src"),
  label: "notes",
});
emitTree({
  srcRoot: path.join(repoRoot, "packages/features/qa/src"),
  dist: path.join(repoRoot, "packages/features/qa/dist"),
  emittedFromSrc: path.join("packages/features/qa/src"),
  label: "qa",
});
rewriteTranslationProviderImports(
  path.join(repoRoot, "packages/features/translation/dist"),
);
rewriteTranslationProviderImports(
  path.join(repoRoot, "packages/features/term-extraction/dist"),
);
rewriteTranslationProviderImports(
  path.join(repoRoot, "packages/features/qa/dist"),
);
rewriteQaMarkdownImports(path.join(repoRoot, "packages/features/qa/dist"));

function buildDependency(dependency) {
  if (!existsSync(tscJs)) {
    fail(`missing TypeScript compiler at ${tscJs}`);
  }
  const config = path.join(repoRoot, dependency, "tsconfig.build.json");
  const result = spawnSync(process.execPath, [tscJs, "-p", config], {
    cwd: repoRoot,
    stdio: "inherit",
  });
  if (result.error !== undefined) {
    fail(result.error.message);
  }
  if ((result.status ?? 1) !== 0) {
    process.exit(result.status === null ? 1 : result.status);
  }
}

function emitTree(input) {
  const files = listTs(input.srcRoot).filter(
    (file) =>
      !file.includes(`${path.sep}testing${path.sep}`) &&
      !file.includes(`${path.sep}ui${path.sep}`),
  );
  if (files.length === 0) {
    fail(`no TypeScript sources for ${input.label}`);
  }
  if (!existsSync(tscJs)) {
    fail(`missing TypeScript compiler at ${tscJs}`);
  }
  const staging = path.join(
    tmpdir(),
    `oi-emit-${input.label}-${String(process.pid)}`,
  );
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
  const emitted = path.join(staging, input.emittedFromSrc);
  rmSync(input.dist, { recursive: true, force: true });
  mkdirSync(input.dist, { recursive: true });
  cpSync(emitted, input.dist, { recursive: true });
  rmSync(staging, { recursive: true, force: true });
}

function rewriteQaMarkdownImports(directory) {
  const markdownSrc = "../../../markdown/src/index.js";
  const markdownDist = "../../../markdown/dist/index.js";
  for (const file of listJs(directory)) {
    const source = readFileSync(file, "utf8");
    const next = source
      .replaceAll(markdownSrc, markdownPackageImport)
      .replaceAll(markdownDist, markdownPackageImport);
    if (next !== source) {
      writeFileSync(file, next);
    }
  }
}

function rewriteTranslationProviderImports(directory) {
  for (const file of listJs(directory)) {
    const source = readFileSync(file, "utf8");
    const next = source
      .replaceAll(providersSrcImport, providersPackageImport)
      .replaceAll(providersDistImport, providersPackageImport);
    if (next !== source) {
      writeFileSync(file, next);
    }
  }
}

function listTs(directory) {
  return listBySuffix(directory, ".ts");
}

function listJs(directory) {
  return listBySuffix(directory, ".js");
}

function listBySuffix(directory, suffix) {
  const found = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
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

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}
