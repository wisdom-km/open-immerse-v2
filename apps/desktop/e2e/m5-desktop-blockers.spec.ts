import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { type ElectronApplication, type Page } from "@playwright/test";

import { CONTENT_SECURITY_POLICY } from "../src/main/security/csp.js";
import { expect, test } from "./fixtures/electron-app.js";

test("keeps style-src self and omits unsafe-inline on the reader document", async ({
  desktop,
}) => {
  const page = desktop.page;
  const response = await page.reload();
  const policy = response?.headers()["content-security-policy"] ?? "";
  expect(policy).toBe(CONTENT_SECURITY_POLICY);
  expect(policy.includes("style-src 'self'")).toBe(true);
  expect(policy.includes("unsafe-inline")).toBe(false);
  expect(policy.includes("unsafe-eval")).toBe(false);
  await openSample(desktop.app, page);
  await page.getByRole("button", { name: "侧栏" }).click();
  await expect(page.getByRole("complementary", { name: "侧栏" })).toBeVisible();
  await selectPaper(page);
  await expect(page.getByRole("toolbar")).toBeVisible();
});

test("closes the selection toolbar on the first Escape and the sidebar on the second", async ({
  desktop,
}) => {
  const page = desktop.page;
  await openSample(desktop.app, page);
  await page.getByRole("button", { name: "侧栏" }).click();
  await expect(page.getByRole("complementary", { name: "侧栏" })).toBeVisible();
  await selectPaper(page);
  await expect(page.getByRole("toolbar")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("toolbar")).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "侧栏" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("complementary", { name: "侧栏" })).toHaveCount(
    0,
  );
});

test("switches the open sidebar to terms from the native view menu", async ({
  desktop,
}) => {
  const page = desktop.page;
  await openSample(desktop.app, page);
  await page.getByRole("button", { name: "侧栏" }).click();
  await expect(page.getByRole("tab", { name: "笔记" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await clickMenu(desktop.app, "术语");
  await expect(page.getByRole("complementary", { name: "侧栏" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "术语" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

async function openSample(app: ElectronApplication, page: Page): Promise<void> {
  const dir = await mkdtemp(path.join(tmpdir(), "oi-pdf-"));
  const pdfPath = path.join(dir, "sample.pdf");
  await writeFile(pdfPath, textPdf("Paper"));
  try {
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialogSync = () => [filePath];
    }, pdfPath);
    await page.getByRole("button", { name: "打开文件…" }).click();
    await page.getByRole("cell", { name: "sample" }).dblclick();
    await expect(page.getByText("第 1 / 1 页")).toBeVisible();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function selectPaper(page: Page): Promise<void> {
  const target = page.getByRole("heading", { name: "sample" });
  await expect(target).toBeVisible();
  await page.evaluate(
    `(() => {
      const node = document.querySelector('[aria-label="sample"] h1');
      if (node === null) return;
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.dispatchEvent(new Event("selectionchange"));
    })()`,
  );
}

async function clickMenu(
  app: ElectronApplication,
  label: string,
): Promise<void> {
  const clicked: unknown = await app.evaluate(({ Menu }, name) => {
    const isClick = (value: unknown): value is () => void =>
      typeof value === "function";
    const stack = [Menu.getApplicationMenu()];
    while (stack.length > 0) {
      const menu = stack.pop();
      if (menu === null || menu === undefined) continue;
      for (const item of menu.items) {
        if (item.label === name && isClick(item.click)) {
          item.click();
          return true;
        }
        if (item.submenu) stack.push(item.submenu);
      }
    }
    return false;
  }, label);
  expect(clicked).toBe(true);
}

function textPdf(text: string): string {
  const escaped = text.replace(/[\\()]/g, "\\$&");
  const stream = `BT /F1 24 Tf 20 350 Td (${escaped}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 400] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${String(Buffer.byteLength(stream, "utf8"))} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  const chunks = ["%PDF-1.4\n"];
  const offsets = [0];
  for (const [index, body] of objects.entries()) {
    offsets.push(Buffer.byteLength(chunks.join(""), "utf8"));
    chunks.push(`${String(index + 1)} 0 obj\n${body}\nendobj\n`);
  }
  const startxref = Buffer.byteLength(chunks.join(""), "utf8");
  let xref = `xref\n0 ${String(objects.length + 1)}\n0000000000 65535 f \n`;
  for (let index = 1; index <= objects.length; index += 1) {
    xref += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  chunks.push(xref);
  chunks.push(
    `trailer\n<< /Size ${String(objects.length + 1)} /Root 1 0 R >>\nstartxref\n${String(startxref)}\n%%EOF\n`,
  );
  return chunks.join("");
}
