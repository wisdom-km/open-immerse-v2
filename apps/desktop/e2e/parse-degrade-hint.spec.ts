import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { type ElectronApplication, type Page } from "@playwright/test";

import { blankPdf } from "./blank-pdf.js";
import { expect, test } from "./fixtures/electron-app.js";

const SENTENCE = "AI 服务尚未配置。";
const EMPTY_COPY = "这篇论文还没有译文。可以先读原文文字层";
const OLD_SENTENCE = "解析服务尚未配置。";
const OLD_EMPTY = "本阶段暂不提供译文，请先阅读原文。";

test("shows the unconfigured sentence only in contrast and translation", async ({
  desktop,
}) => {
  const page = desktop.page;
  await openSample(desktop.app, page);
  await expect(page.locator(".oi-reader-column")).toBeVisible();
  await expect(page.getByText(SENTENCE, { exact: true })).toHaveCount(0);
  await expect(page.locator(".oi-reader-chip")).toHaveCount(0);
  await expect(
    page.locator("[data-slot='view-mode-empty-degrade']"),
  ).toHaveCount(0);

  await clickMenu(desktop.app, "对照");
  await expect(degradeSlot(page)).toHaveText(SENTENCE);
  await expect(degradeSlot(page)).toHaveAttribute("role", "status");
  await expect(page.getByText(EMPTY_COPY, { exact: true })).toBeVisible();
  await expect(page.getByText(OLD_EMPTY, { exact: true })).toHaveCount(0);
  await expect(page.getByText(OLD_SENTENCE, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /切到原文/ })).toBeVisible();
  await expect(page.getByRole("link", { name: SENTENCE })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "开始翻译" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "去设置" })).toHaveCount(1);
  await expect(page.locator(".oi-reader-column")).toBeVisible();
  await expect(page.locator(".oi-reader-column")).not.toContainText(SENTENCE);
  await expect(page.locator(".oi-reader-bar")).not.toContainText(SENTENCE);
  await expect(page.locator(".oi-reader-live")).not.toContainText(SENTENCE);
  expect(await slotFollowsCopy(page)).toBe(true);
  await page.getByRole("link", { name: "去设置" }).click();
  await expect(page.getByRole("heading", { name: "AI 服务" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "设置" });
  await expect(nav.getByRole("button", { name: "AI 服务" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "隐私与数据" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "关于" })).toBeVisible();
  await expect(nav.getByRole("button")).toHaveCount(3);
  await expect(page.getByRole("form", { name: "术语抽取" })).toBeVisible();
  await expect(page.getByRole("form", { name: "问答" })).toBeVisible();
  await expect(page.getByRole("button", { name: "保存" })).toHaveCount(4);
  await expect(page.getByRole("button", { name: "测试连接" })).toHaveCount(0);
  expect(await settingsRows(page)).toEqual({
    count: 24,
    separated: true,
    fieldHeight: true,
    primary: true,
  });
  await page.getByRole("button", { name: "返回" }).click();
  await expect(page.getByText("第 1 / 1 页")).toBeVisible();
  await expect(page.getByText(EMPTY_COPY, { exact: true })).toBeVisible();
  await expect(page.getByText(OLD_EMPTY, { exact: true })).toHaveCount(0);
  await expect(page.getByText(OLD_SENTENCE, { exact: true })).toHaveCount(0);

  await clickMenu(desktop.app, "原文");
  await expect(page.getByText(SENTENCE, { exact: true })).toHaveCount(0);
  await expect(page.locator(".oi-reader-column")).toBeVisible();

  await clickMenu(desktop.app, "译文");
  await expect(degradeSlot(page)).toHaveText(SENTENCE);
  await expect(page.locator(".oi-reader-column")).not.toContainText(SENTENCE);
  await expect(page.locator(".oi-reader")).toHaveCount(1);
});

test("keeps the page and scroll after returning from settings", async ({
  desktop,
}) => {
  const page = desktop.page;
  await openSample(desktop.app, page, 5);
  await clickMenu(desktop.app, "转到页码…");
  await expect(page.getByRole("textbox")).toBeFocused();
  await page.getByRole("textbox").fill("3");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "转到页码，第 3 / 5 页" }),
  ).toBeVisible();
  await clickMenu(desktop.app, "译文");
  await expect(page.getByText(EMPTY_COPY, { exact: true })).toBeVisible();
  await expect(degradeSlot(page)).toHaveText(SENTENCE);
  await expect(
    page.getByRole("button", { name: "转到页码，第 3 / 5 页" }),
  ).toBeVisible();
  const scrolled = await columnScroll(page);
  expect(scrolled).toBeGreaterThan(0);
  await page.getByRole("link", { name: "去设置" }).click();
  await expect(page.getByRole("heading", { name: "AI 服务" })).toBeVisible();
  await page.getByRole("button", { name: "返回" }).click();
  await expect(
    page.getByRole("button", { name: "转到页码，第 3 / 5 页" }),
  ).toBeVisible();
  await expect(page.getByText(EMPTY_COPY, { exact: true })).toBeVisible();
  await expect(degradeSlot(page)).toHaveText(SENTENCE);
  expect(await columnScroll(page)).toBe(scrolled);
});

test("hides the sentence when the seam is configured or a W7 error", async ({
  desktop,
}) => {
  const page = desktop.page;
  await openSample(desktop.app, page);
  for (const result of [
    {
      ok: true,
      value: { multimodal: "configured", translation: "configured" },
    },
    { ok: false, error: { code: "storage_corrupt", retryable: false } },
    { ok: false, error: { code: "secret_unavailable", retryable: false } },
    { ok: false, error: { code: "handler_threw", retryable: true } },
  ]) {
    await replaceAiServiceStatus(desktop.app, result);
    if (result.ok) {
      await replaceStartDocument(desktop.app);
    }
    await clickMenu(desktop.app, "返回文献库");
    await expect(page.locator(".oi-reader")).toHaveCount(0);
    await page.getByRole("cell", { name: "sample" }).dblclick();
    await expect(page.getByText("第 1 / 1 页")).toBeVisible();
    await clickMenu(desktop.app, "对照");
    await expect(degradeSlot(page)).toHaveText("");
    await expect(degradeSlot(page)).not.toHaveAttribute("role", "status");
    await expect(page.getByText(EMPTY_COPY, { exact: true })).toBeVisible();
    await expect(page.getByText(OLD_EMPTY, { exact: true })).toHaveCount(0);
    await expect(page.getByText(SENTENCE, { exact: true })).toHaveCount(0);
    await expect(page.getByText(OLD_SENTENCE, { exact: true })).toHaveCount(0);
    await expect(page.getByText("去设置", { exact: true })).toHaveCount(0);
    await expect(page.locator(".oi-reader-column")).toBeVisible();
    await clickMenu(desktop.app, "译文");
    await expect(degradeSlot(page)).toHaveText("");
    await expect(page.getByText(SENTENCE, { exact: true })).toHaveCount(0);
    await clickMenu(desktop.app, "原文");
    await expect(page.locator(".oi-reader-column")).toBeVisible();
    await expect(page.getByText(SENTENCE, { exact: true })).toHaveCount(0);
  }
});

function degradeSlot(page: Page): ReturnType<Page["locator"]> {
  return page.locator("[data-slot='view-mode-empty-degrade']");
}

async function columnScroll(page: Page): Promise<number> {
  const value: unknown = await page.evaluate(
    "(() => { const node = document.querySelector('.oi-reader-column'); return node === null ? -1 : node.scrollTop; })()",
  );
  if (typeof value !== "number") throw new Error("column scroll");
  return value;
}

async function settingsRows(page: Page): Promise<{
  readonly count: number;
  readonly separated: boolean;
  readonly fieldHeight: boolean;
  readonly primary: boolean;
}> {
  const rows = page.locator(".oi-settings-row");
  const count = await rows.count();
  let separated = count > 0;
  let fieldHeight = count > 0;
  for (let index = 0; index < count; index += 1) {
    const row = rows.nth(index);
    const label = await row.locator(".oi-settings-row-label").boundingBox();
    const field = await row.locator("input, textarea, select").boundingBox();
    const hosts = (await row.getAttribute("class"))?.includes(
      "oi-settings-row-hosts",
    );
    if (label === null || field === null) {
      separated = false;
      fieldHeight = false;
      continue;
    }
    const overlaps =
      label.x < field.x + field.width &&
      field.x < label.x + label.width &&
      label.y < field.y + field.height &&
      field.y < label.y + label.height;
    if (overlaps || field.width <= 0) {
      separated = false;
    }
    const minHeight = hosts === true ? 56 : 28;
    if (field.height + 0.5 < minHeight) {
      fieldHeight = false;
    }
  }
  const painted: unknown = await page.evaluate(
    "(() => { const node = document.querySelector('button.oi-settings-save'); const shell = document.querySelector('.oi-settings'); if (!(node instanceof HTMLElement) || !(shell instanceof HTMLElement)) return false; const button = getComputedStyle(node); const pageColor = getComputedStyle(shell).backgroundColor; return button.height === '28px' && button.backgroundColor !== 'rgba(0, 0, 0, 0)' && button.backgroundColor !== pageColor; })()",
  );
  return {
    count,
    separated,
    fieldHeight,
    primary: painted === true,
  };
}

async function slotFollowsCopy(page: Page): Promise<boolean> {
  const value: unknown = await page.evaluate(
    "(() => { const copy = document.querySelector('[data-slot=\"view-mode-empty-copy\"]'); const degrade = document.querySelector('[data-slot=\"view-mode-empty-degrade\"]'); const link = document.querySelector('[data-view-mode-return]'); if (copy === null || degrade === null || link === null) return false; const after = Node.DOCUMENT_POSITION_FOLLOWING; return (copy.compareDocumentPosition(degrade) & after) !== 0 && (degrade.compareDocumentPosition(link) & after) !== 0 && degrade.querySelector('a, button') === null; })()",
  );
  return value === true;
}

async function replaceAiServiceStatus(
  app: ElectronApplication,
  result: unknown,
): Promise<void> {
  const replaced: unknown = await app.evaluate(({ ipcMain }, next) => {
    ipcMain.removeHandler("settings.getAiServiceStatus");
    ipcMain.handle("settings.getAiServiceStatus", () => next);
    return true;
  }, result);
  expect(replaced).toBe(true);
}

async function replaceStartDocument(app: ElectronApplication): Promise<void> {
  const replaced: unknown = await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler("translation.startDocument");
    ipcMain.handle("translation.startDocument", () => ({
      ok: true,
      value: { jobId: "e2e-status-stub", queuedBlocks: 0, reusedBlocks: 0 },
    }));
    return true;
  });
  expect(replaced).toBe(true);
}

async function openSample(
  app: ElectronApplication,
  page: Page,
  pageCount = 1,
): Promise<void> {
  const dir = await mkdtemp(path.join(tmpdir(), "oi-pdf-"));
  const pdfPath = path.join(dir, "sample.pdf");
  await writeFile(pdfPath, blankPdf(pageCount));
  try {
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialogSync = () => [filePath];
    }, pdfPath);
    await page.getByRole("button", { name: "打开文件…" }).click();
    await page.getByRole("cell", { name: "sample" }).dblclick();
    await expect(
      page.getByText(`第 1 / ${String(pageCount)} 页`),
    ).toBeVisible();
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
