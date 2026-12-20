import { cpSync, copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { argv } from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const desktop = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const uiKit = path.resolve(desktop, "../../packages/ui-kit");

export const katexCssFileName = "katex.min.css";
export const katexFontsDirName = "fonts";
export const katexRendererDir = path.join(desktop, "src/renderer");

export function katexCssSource() {
  const require = createRequire(path.join(uiKit, "package.json"));
  return require.resolve("katex/dist/katex.min.css");
}

export function katexFontsSource() {
  return path.join(path.dirname(katexCssSource()), katexFontsDirName);
}

export function copyKatexAssets(dir = katexRendererDir) {
  mkdirSync(dir, { recursive: true });
  const cssSource = katexCssSource();
  const cssDest = path.join(dir, katexCssFileName);
  copyFileSync(cssSource, cssDest);
  const fontsDest = path.join(dir, katexFontsDirName);
  cpSync(katexFontsSource(), fontsDest, { recursive: true });
  return { cssSource, cssDest, fontsDest };
}

const invoked = argv[1];
if (invoked && import.meta.url === pathToFileURL(invoked).href) {
  copyKatexAssets();
}
