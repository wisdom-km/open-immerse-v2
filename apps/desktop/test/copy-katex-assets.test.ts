import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, it } from "vitest";

import { respond } from "../src/main/protocol-response.js";
import { CONTENT_SECURITY_POLICY } from "../src/main/security/csp.js";

const copyScript = pathToFileURL(
  path.resolve("apps/desktop/scripts/copy-katex-assets.mjs"),
).href;

it("copies katex css and fonts that the app protocol can serve", async () => {
  const tool = (await import(copyScript)) as {
    copyKatexAssets(dir?: string): {
      readonly cssDest: string;
      readonly fontsDest: string;
    };
    katexCssFileName: string;
  };
  expect(tool.katexCssFileName).toBe("katex.min.css");
  const root = mkdtempSync(path.join(tmpdir(), "oi-katex-"));
  try {
    const copied = tool.copyKatexAssets(root);
    const css = readFileSync(copied.cssDest, "utf8");
    expect(css.includes(".katex")).toBe(true);
    expect(css.includes(".katex .msupsub")).toBe(true);
    expect(css.includes("url(fonts/KaTeX_Main-Regular.woff2)")).toBe(true);
    const fonts = readdirSync(copied.fontsDest);
    expect(fonts.some((name) => name.endsWith(".woff2"))).toBe(true);
    const style = respond(root, "oi-app://app/katex.min.css", "GET");
    const font = respond(
      root,
      "oi-app://app/fonts/KaTeX_Main-Regular.woff2",
      "GET",
    );
    expect(style.status).toBe(200);
    expect(font.status).toBe(200);
    expect(style.headers.get("content-type")).toBe("text/css; charset=utf-8");
    expect(font.headers.get("content-type")).toBe("font/woff2");
    expect(style.headers.get("content-security-policy")).toBe(
      CONTENT_SECURITY_POLICY,
    );
    expect(font.headers.get("content-security-policy")).toBe(
      CONTENT_SECURITY_POLICY,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
