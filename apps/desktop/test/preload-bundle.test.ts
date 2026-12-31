import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";

const script = path.resolve("apps/desktop/scripts/use-cjs-preload.mjs");
const relativeRequire = /require\((["'])\.\.?\/[^"']+\1\)/;

it("inlines the generated preload module into one cjs file", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oi-preload-bundle-"));
  try {
    writeFileSync(
      path.join(root, "oi.generated.js"),
      "exports.createOi = function createOi() { return { ready: true }; };\n",
    );
    writeFileSync(
      path.join(root, "index.js"),
      'const generated = require("./oi.generated.js");\nexports.createOi = generated.createOi;\n',
    );
    execFileSync(process.execPath, [script, root], { stdio: "pipe" });
    const bundled = readFileSync(path.join(root, "index.cjs"), "utf8");
    expect(bundled).not.toMatch(relativeRequire);
    const loaded = createRequire(import.meta.url)(
      path.join(root, "index.cjs"),
    ) as {
      createOi: () => { ready: boolean };
    };
    expect(loaded.createOi()).toEqual({ ready: true });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("inlines every sibling require and exposes oi without oiExtract", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oi-preload-bundle-"));
  try {
    writeFileSync(
      path.join(root, "oi.generated.js"),
      "exports.createOi = function createOi() { return { ready: true }; };\n",
    );
    writeFileSync(
      path.join(root, "page-image-port.js"),
      "exports.attachPageImagePort = function attachPageImagePort() { return { ready: true }; };\n",
    );
    writeFileSync(
      path.join(root, "index.js"),
      [
        'const generated = require("./oi.generated.js");',
        'const port = require("./page-image-port.js");',
        "const exposed = {};",
        "exposed.oi = generated.createOi();",
        "exposed.port = port.attachPageImagePort();",
        "exports.exposed = exposed;",
        "",
      ].join("\n"),
    );
    execFileSync(process.execPath, [script, root], { stdio: "pipe" });
    const bundled = readFileSync(path.join(root, "index.cjs"), "utf8");
    expect(bundled).not.toMatch(relativeRequire);
    const loaded = createRequire(import.meta.url)(
      path.join(root, "index.cjs"),
    ) as {
      exposed: {
        oi: { ready: boolean };
        port: { ready: boolean };
      };
    };
    expect(loaded.exposed.oi).toEqual({ ready: true });
    expect(loaded.exposed.port).toEqual({ ready: true });
    expect(bundled).not.toContain("oiExtract");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("fails the preload bundle when the generated module is not required", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oi-preload-bundle-"));
  try {
    writeFileSync(
      path.join(root, "oi.generated.js"),
      "exports.createOi = () => ({});\n",
    );
    writeFileSync(path.join(root, "index.js"), "exports.oi = {};\n");
    expect(() => {
      execFileSync(process.execPath, [script, root], { stdio: "pipe" });
    }).toThrow();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("fails the preload bundle when a parent relative require remains", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oi-preload-bundle-"));
  try {
    writeFileSync(
      path.join(root, "oi.generated.js"),
      "exports.createOi = function createOi() { return { ready: true }; };\n",
    );
    writeFileSync(
      path.join(root, "index.js"),
      'const generated = require("./oi.generated.js");\nrequire("../outside.js");\nexports.createOi = generated.createOi;\n',
    );
    expect(() => {
      execFileSync(process.execPath, [script, root], { stdio: "pipe" });
    }).toThrow();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("leaves no relative require in the built desktop preload", () => {
  const built = path.resolve("apps/desktop/dist/preload/index.cjs");
  if (!existsSync(built)) {
    return;
  }
  const bundled = readFileSync(built, "utf8");
  expect(bundled).not.toMatch(relativeRequire);
  expect(bundled).toContain('exposeInMainWorld("oi"');
  expect(bundled).not.toContain("oiExtract");
  expect(bundled).toContain("pdfExtract.pageImagePort");
});
