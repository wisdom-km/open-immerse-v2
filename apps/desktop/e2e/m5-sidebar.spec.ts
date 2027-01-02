import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { type ElectronApplication, type Page } from "@playwright/test";

import { blankPdf } from "./blank-pdf.js";
import { expect, test } from "./fixtures/electron-app.js";

test("opens notes and qa from the sidebar and native view menu", async ({
  desktop,
}) => {
  const page = desktop.page;
  await openSample(desktop.app, page);
  await expect(page.getByRole("button", { name: "侧栏" })).toBeVisible();
  await page.getByRole("button", { name: "侧栏" }).click();
  await expect(page.getByRole("tab", { name: "笔记" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "问答" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "术语" })).toBeVisible();
  await page.getByRole("tab", { name: "问答" }).click();
  await expect(page.getByRole("heading", { name: "问答" })).toBeVisible();
  await clickMenu(desktop.app, "笔记");
  await expect(page.getByRole("tab", { name: "笔记" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const exportItem = await menuEnabled(desktop.app, "导出笔记…");
  expect(exportItem).toBe(true);
});

async function openSample(app: ElectronApplication, page: Page): Promise<void> {
  const dir = await mkdtemp(path.join(tmpdir(), "oi-pdf-"));
  const pdfPath = path.join(dir, "sample.pdf");
  await writeFile(pdfPath, blankPdf(2));
  try {
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialogSync = () => [filePath];
    }, pdfPath);
    await page.getByRole("button", { name: "打开文件…" }).click();
    await page.getByRole("cell", { name: "sample" }).dblclick();
    await expect(page.getByText("第 1 / 2 页")).toBeVisible();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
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

async function menuEnabled(
  app: ElectronApplication,
  label: string,
): Promise<boolean> {
  const enabled: unknown = await app.evaluate(({ Menu }, name) => {
    const stack = [Menu.getApplicationMenu()];
    while (stack.length > 0) {
      const menu = stack.pop();
      if (menu === null || menu === undefined) continue;
      for (const item of menu.items) {
        if (item.label === name) return item.enabled;
        if (item.submenu) stack.push(item.submenu);
      }
    }
    return false;
  }, label);
  return enabled === true;
}
