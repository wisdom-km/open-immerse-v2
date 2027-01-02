import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, it } from "vitest";

const desktop = path.resolve("apps/desktop");

it("builds a Windows pnpm deploy command from npm_execpath", async () => {
  const command = await loadDeploy();
  const invocation = command.pnpmDeployCommand({
    target: "C:\\stage",
    execPath: "C:\\node.exe",
    platform: "win32",
    npmExecPath: "C:\\pnpm\\bin\\pnpm.cjs",
  });
  expect(invocation).toEqual({
    command: "C:\\node.exe",
    args: [
      "C:\\pnpm\\bin\\pnpm.cjs",
      "--filter",
      "desktop",
      "deploy",
      "--prod",
      "--legacy",
      "C:\\stage",
    ],
  });
});

it("falls back to cmd.exe on Windows when npm_execpath and corepack.js are missing", async () => {
  const command = await loadDeploy();
  const invocation = command.pnpmDeployCommand({
    target: "C:\\out\\stage",
    execPath: "C:\\node.exe",
    platform: "win32",
    npmExecPath: "",
    pathApi: path.win32,
    exists: () => false,
  });
  expect(invocation.command).toBe("cmd.exe");
  expect(invocation.args.slice(0, 3)).toEqual(["/d", "/s", "/c"]);
  expect(invocation.args[3]).toContain("corepack pnpm --filter desktop deploy");
  expect(invocation.args[3]).toContain("C:\\out\\stage");
});

it("builds a POSIX pnpm deploy command through node and corepack.js", async () => {
  const command = await loadDeploy();
  const invocation = command.pnpmDeployCommand({
    target: "/tmp/stage",
    execPath: "/usr/bin/node",
    platform: "linux",
    npmExecPath: "",
    pathApi: path.posix,
    exists: (candidate: string) =>
      candidate === "/usr/lib/node_modules/corepack/dist/corepack.js",
  });
  expect(invocation).toEqual({
    command: "/usr/bin/node",
    args: [
      "/usr/lib/node_modules/corepack/dist/corepack.js",
      "pnpm",
      "--filter",
      "desktop",
      "deploy",
      "--prod",
      "--legacy",
      "/tmp/stage",
    ],
  });
});

it("rewrites packaged cross-package imports to workspace names", async () => {
  const rewrite = await loadRewrite();
  expect(
    rewrite.rewriteSource(
      'import { x } from "../../../../providers/dist/index.js";\n',
    ),
  ).toBe('import { x } from "@oi/providers";\n');
  expect(
    rewrite.rewriteSource(
      "import { x } from '../../../../providers/src/index.js';\n",
    ),
  ).toBe("import { x } from '@oi/providers';\n");
  expect(
    rewrite.rewriteSource(
      'import { renderMarkdown } from "../../../markdown/dist/index.js";\n',
    ),
  ).toBe('import { renderMarkdown } from "@oi/feature-markdown";\n');
});

it("rejects staged ESM imports that escape the package root", async () => {
  const check = await loadEsm();
  const root = mkdtempSync(path.join(tmpdir(), "oi-esm-"));
  try {
    writeEscapingStage(root);
    expect(() => {
      check.assertStageEsmImports(root);
    }).toThrow(/escapes/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("accepts staged ESM imports after rewriting to @oi package names", async () => {
  const rewrite = await loadRewrite();
  const check = await loadEsm();
  const root = mkdtempSync(path.join(tmpdir(), "oi-esm-ok-"));
  try {
    writeEscapingStage(root);
    rewrite.rewriteStageImports(root);
    writeOiPackage(root, "providers", "./dist/index.js");
    check.assertStageEsmImports(root);
    const source = readFileSync(
      path.join(
        root,
        "node_modules/@oi/feature-qa/dist/adapters/llm-chat-provider.js",
      ),
      "utf8",
    );
    expect(source).toContain("@oi/providers");
    expect(source).not.toContain("providers/dist/index.js");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("picks win-unpacked exe when the NSIS installer is also in release/", async () => {
  const finder = await loadFinder();
  const root = mkdtempSync(path.join(tmpdir(), "oi-release-"));
  try {
    mkdirSync(path.join(root, "win-unpacked"), { recursive: true });
    writeFileSync(path.join(root, "Open Immerse Setup 0.0.0.exe"), "");
    writeFileSync(path.join(root, "win-unpacked", "Open Immerse.exe"), "");
    writeFileSync(
      path.join(root, "win-unpacked", "Uninstall Open Immerse.exe"),
      "",
    );
    expect(finder.findPackagedApp(root)).toBe(
      path.join(root, "win-unpacked", "Open Immerse.exe"),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("brands stage package.json as Open Immerse", async () => {
  const brand = await loadBrand();
  const root = mkdtempSync(path.join(tmpdir(), "oi-brand-"));
  try {
    writeFileSync(
      path.join(root, "package.json"),
      `${JSON.stringify({ name: "desktop", main: "dist/main/index.js" }, null, 2)}\n`,
    );
    brand.brandStagePackage(root);
    const manifest = JSON.parse(
      readFileSync(path.join(root, "package.json"), "utf8"),
    ) as { name: string; productName: string };
    expect(manifest.productName).toBe("Open Immerse");
    expect(manifest.name).toBe("open-immerse");
    expect(manifest.name).not.toBe("desktop");
    expect(manifest.productName).not.toBe("desktop");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("keeps desktop package name and adds productName Open Immerse", () => {
  const manifest = JSON.parse(
    readFileSync(path.join(desktop, "package.json"), "utf8"),
  ) as { name: string; productName: string };
  expect(manifest.name).toBe("desktop");
  expect(manifest.productName).toBe("Open Immerse");
});

async function loadDeploy() {
  return (await import(
    pathToFileURL(path.join(desktop, "scripts/pnpm-deploy-command.mjs")).href
  )) as {
    pnpmDeployCommand(input: {
      target: string;
      execPath?: string;
      platform?: string;
      npmExecPath?: string;
      pathApi?: typeof path.win32;
      exists?: (candidate: string) => boolean;
    }): { command: string; args: string[] };
  };
}

async function loadRewrite() {
  return (await import(
    pathToFileURL(path.join(desktop, "scripts/rewrite-stage-imports.mjs")).href
  )) as {
    rewriteSource(source: string): string;
    rewriteStageImports(stageRoot: string): void;
  };
}

async function loadEsm() {
  return (await import(
    pathToFileURL(path.join(desktop, "scripts/stage-esm-check.mjs")).href
  )) as {
    assertStageEsmImports(stageRoot: string): void;
  };
}

async function loadFinder() {
  return (await import(
    pathToFileURL(path.join(desktop, "scripts/find-packaged-app.mjs")).href
  )) as {
    findPackagedApp(releaseRoot: string): string | undefined;
  };
}

async function loadBrand() {
  return (await import(
    pathToFileURL(path.join(desktop, "scripts/brand-stage-package.mjs")).href
  )) as {
    brandStagePackage(stageRoot: string): void;
  };
}

function writeEscapingStage(root: string): void {
  const file = path.join(
    root,
    "node_modules/@oi/feature-qa/dist/adapters/llm-chat-provider.js",
  );
  mkdirSync(path.dirname(file), { recursive: true });
  mkdirSync(path.join(root, "dist/main"), { recursive: true });
  writeFileSync(path.join(root, "dist/main/index.js"), "export {}\n");
  writeFileSync(
    file,
    'import { createChatTransport } from "../../../../providers/dist/index.js";\n',
  );
}

function writeOiPackage(root: string, folder: string, entry: string): void {
  const packageRoot = path.join(root, "node_modules/@oi", folder);
  mkdirSync(path.join(packageRoot, "dist"), { recursive: true });
  writeFileSync(
    path.join(packageRoot, "package.json"),
    `${JSON.stringify({
      name: `@oi/${folder}`,
      exports: { ".": { default: entry } },
    })}\n`,
  );
  writeFileSync(path.join(packageRoot, entry), "export {}\n");
}
