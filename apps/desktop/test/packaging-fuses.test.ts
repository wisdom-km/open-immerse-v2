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

import { standardFontDataUrl } from "../src/main/terms-pdf-text.js";

const desktop = path.resolve("apps/desktop");

it("keeps the seven ARCHITECTURE §9 fuse switches", async () => {
  const config = (await import(
    pathToFileURL(path.join(desktop, "scripts/fuses-config.mjs")).href
  )) as {
    architectureFuses: Record<string, boolean>;
  };
  expect(config.architectureFuses).toEqual({
    RunAsNode: false,
    EnableNodeOptionsEnvironmentVariable: false,
    EnableNodeCliInspectArguments: false,
    EnableCookieEncryption: true,
    OnlyLoadAppFromAsar: true,
    EnableEmbeddedAsarIntegrityValidation: true,
    GrantFileProtocolExtraPrivileges: false,
  });
});

it("keeps electron-builder product, asar, nsis, and dmg constraints", () => {
  const yaml = readFileSync(path.join(desktop, "electron-builder.yml"), "utf8");
  expect(yamlValue(yaml, "productName")).toBe("Open Immerse");
  expect(yaml).toMatch(/linux:[\s\S]*executableName:\s*open-immerse/);
  expect(yaml).not.toMatch(/^executableName:/m);
  expect(yamlValue(yaml, "appId")).toBe("com.openimmerse.desktop");
  expect(yamlValue(yaml, "asar")).toBe("true");
  expect(yamlValue(yaml, "output")).toBe("../../release");
  expect(yamlValue(yaml, "deleteAppDataOnUninstall")).toBe("false");
  expect(yamlValue(yaml, "oneClick")).toBe("false");
  expect(yamlValue(yaml, "allowToChangeInstallationDirectory")).toBe("true");
  expect(yamlValue(yaml, "createDesktopShortcut")).toBe("true");
  expect(yamlValue(yaml, "createStartMenuShortcut")).toBe("true");
  expect(yaml).toMatch(/win:[\s\S]*target:[\s\S]*- nsis/);
  expect(yaml).toMatch(/mac:[\s\S]*target:[\s\S]*- dmg/);
  expect(yamlValue(yaml, "category")).toBe("public.app-category.productivity");
});

it("accepts a staged renderer layout that resolveRendererRoot can load", async () => {
  const layout = (await import(
    pathToFileURL(path.join(desktop, "scripts/stage-layout.mjs")).href
  )) as {
    assertStageLayout(stageRoot: string, rendererSource: string): void;
    requiredRendererEntries(rendererDir: string): string[];
  };
  const root = mkdtempSync(path.join(tmpdir(), "oi-stage-"));
  try {
    const rendererSource = path.join(root, "src-renderer");
    const stageRoot = path.join(root, "stage");
    writeFixture(rendererSource, stageRoot);
    layout.assertStageLayout(stageRoot, rendererSource);
    expect(layout.requiredRendererEntries(rendererSource)).toContain(
      "library.css",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("reads pdfjs standard fonts from the resolved filesystem directory", () => {
  const font = path.join(standardFontDataUrl(), "LiberationSans-Regular.ttf");
  expect(readFileSync(font).byteLength).toBeGreaterThan(0);
  expect(standardFontDataUrl().startsWith("file:")).toBe(false);
  expect(standardFontDataUrl().endsWith("/")).toBe(true);
});

function yamlValue(source: string, key: string): string {
  const match = new RegExp(`^\\s*${key}:\\s*(.+)$`, "m").exec(source);
  if (match?.[1] === undefined) {
    throw new Error(`missing ${key}`);
  }
  return match[1].replaceAll('"', "").trim();
}

function writeFixture(rendererSource: string, stageRoot: string): void {
  mkdirSync(path.join(rendererSource, "fonts"), { recursive: true });
  mkdirSync(path.join(stageRoot, "dist/main"), { recursive: true });
  mkdirSync(path.join(stageRoot, "dist/preload"), { recursive: true });
  mkdirSync(path.join(stageRoot, "renderer/fonts"), { recursive: true });
  mkdirSync(path.join(stageRoot, "node_modules/pdfjs-dist/standard_fonts"), {
    recursive: true,
  });
  mkdirSync(
    path.join(stageRoot, "node_modules/@oi/feature-library/migrations"),
    {
      recursive: true,
    },
  );
  writeFileSync(path.join(stageRoot, "package.json"), "{}\n");
  writeFileSync(path.join(stageRoot, "dist/main/index.js"), "export {}\n");
  writeFileSync(
    path.join(stageRoot, "dist/preload/index.cjs"),
    "module.exports = {}\n",
  );
  writeFileSync(
    path.join(
      stageRoot,
      "node_modules/@oi/feature-library/migrations/0001_lib_entries.sql",
    ),
    "SELECT 1;\n",
  );
  const files = [
    "index.html",
    "main.js",
    "main.css",
    "katex.min.css",
    "pdf.worker.js",
    "openjpeg_nowasm_fallback.js",
    "jbig2_nowasm_fallback.js",
    "library.css",
    "reader.css",
    "settings.css",
    "markdown-shell.css",
  ];
  for (const name of files) {
    writeFileSync(path.join(rendererSource, name), `${name}\n`);
    writeFileSync(path.join(stageRoot, "renderer", name), `${name}\n`);
  }
  writeFileSync(path.join(rendererSource, "fonts/.keep"), "");
  writeFileSync(path.join(stageRoot, "renderer/fonts/.keep"), "");
}
