import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { type ElectronApplication, type Page } from "@playwright/test";

import { blankPdf } from "./blank-pdf.js";
import { expect, test } from "./fixtures/electron-app.js";

test("counts canvases within the visible page window", async ({ desktop }) => {
  await openSample(desktop.app, desktop.page, 25);
  expectWindow(await canvasReport(desktop.page), 25);
  await desktop.page.evaluate(
    "(() => { const node = document.querySelector('.oi-reader-column'); node.scrollTop = node.scrollHeight / 2; })()",
  );
  await expect
    .poll(async () => pastFirst(await canvasReport(desktop.page)), {
      timeout: 10_000,
    })
    .toBe(true);
});

test("enlarges the pdf page from the menu and leaves the window factor at 1", async ({
  desktop,
}) => {
  const page = desktop.page;
  await openSample(desktop.app, page, 8);
  await page.evaluate(
    "(() => { const node = document.querySelector('.oi-reader-column'); node.scrollTop = node.scrollHeight / 2; })()",
  );
  await expect
    .poll(async () => Math.min(...(await canvasReport(page)).visible), {
      timeout: 10_000,
    })
    .toBeGreaterThan(1);
  const focus = Math.min(...(await canvasReport(page)).visible);
  const width = await canvasCssWidth(page);
  expect(width).toBeGreaterThan(0);
  await clickMenu(desktop.app, "放大");
  await expect
    .poll(async () => canvasCssWidth(page), { timeout: 10_000 })
    .toBeGreaterThan(width);
  expect(await windowZoom(desktop.app)).toBe(1);
  await expect
    .poll(async () => (await canvasReport(page)).visible, { timeout: 10_000 })
    .toContain(focus);
});

test("ctrl wheel enlarges the pdf column and a plain wheel does not", async ({
  desktop,
}) => {
  const page = desktop.page;
  await openSample(desktop.app, page, 8);
  const width = await canvasCssWidth(page);
  const title = await barFont(page);
  const before = await zoomText(page);
  expect(await windowZoom(desktop.app)).toBe(1);
  await page.locator(".oi-reader-column").hover();
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await expect
    .poll(async () => canvasCssWidth(page), { timeout: 10_000 })
    .toBeGreaterThan(width);
  expect(await windowZoom(desktop.app)).toBe(1);
  expect(await barFont(page)).toBe(title);
  // 滚轮先改页面。读屏百分比在手势停稳后才写入，不能在画布变宽的同一拍读取。
  await expect
    .poll(async () => zoomText(page), { timeout: 10_000 })
    .not.toBe(before);
  const zoomed = await zoomText(page);
  await page.mouse.wheel(0, -400);
  expect(await zoomText(page)).toBe(zoomed);
});

test("field stays put on back", async ({ desktop }) => {
  const page = desktop.page;
  await openSample(desktop.app, page, 5);
  await openGoTo(desktop.app, page);
  await clickMenu(desktop.app, "后退");
  await expect(page.locator(".oi-reader")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /第 1 \/ 5/ })).toBeFocused();
});

test("shows the contrast right pane, the original again, and the translation empty state from the menu", async ({
  desktop,
}) => {
  const page = desktop.page;
  await openSample(desktop.app, page, 5);
  const pages = page.getByRole("button", { name: "转到页码，第 1 / 5 页" });
  await expect(pages).toBeVisible();
  await expect(emptyState(page)).toHaveCount(0);

  await clickMenu(desktop.app, "对照");
  await expect(page.locator(".oi-reader-panes > .oi-reader-pane")).toHaveCount(
    2,
  );
  await expect(contrastColumn(page)).toBeVisible();
  await expect(contrastEmpty(page)).toBeVisible();
  await expect(emptyState(page)).toBeVisible();
  await expect.poll(async () => columnInert(page)).toBe(false);
  await expect(pages).toBeVisible();
  await expect(page.locator(".oi-reader")).toHaveCount(1);

  await clickMenu(desktop.app, "原文");
  await expect(emptyState(page)).toHaveCount(0);
  await expect(page.locator(".oi-reader-column")).toBeVisible();
  await expect.poll(async () => columnInert(page)).toBe(false);
  await expect(pages).toBeVisible();
  await expect(page.locator(".oi-reader")).toHaveCount(1);

  await clickMenu(desktop.app, "译文");
  await expect(emptyState(page)).toBeVisible();
  await expect(page.getByText(oldEmptySentence, { exact: true })).toHaveCount(
    0,
  );
  await expect(page.locator(".oi-reader-column")).toHaveCount(1);
  await expect.poll(async () => columnInert(page)).toBe(true);
  await expect(pages).toBeVisible();
  await expect(page.locator(".oi-reader")).toHaveCount(1);
  await expect(page.getByText("开始翻译", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "去设置" })).toHaveCount(1);
  await expect(page.getByText("正在翻译", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "重译" })).toHaveCount(0);
});

test("returns to the original pane from the empty-state link and keeps the page", async ({
  desktop,
}) => {
  const page = desktop.page;
  await openSample(desktop.app, page, 5);
  await openGoTo(desktop.app, page);
  await page.getByRole("textbox").fill("3");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "转到页码，第 3 / 5 页" }),
  ).toBeVisible();
  const scrolled = await columnScroll(page);
  expect(scrolled).toBeGreaterThan(0);
  await clickMenu(desktop.app, "译文");
  await expect(emptyState(page)).toBeVisible();
  await page.getByRole("link", { name: "切到原文（Ctrl+1）" }).click();
  await expect(emptyState(page)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "转到页码，第 3 / 5 页" }),
  ).toBeVisible();
  expect(await columnScroll(page)).toBe(scrolled);
});

test("jumps with the menu, steps back, and history back stays in the reader", async ({
  desktop,
}) => {
  const page = desktop.page;
  await openSample(desktop.app, page, 5);
  await openGoTo(desktop.app, page);
  await page.getByRole("textbox").fill("3");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "转到页码，第 3 / 5 页" }),
  ).toBeVisible();
  await menuBack(desktop.app, page);
  await expect(
    page.getByRole("button", { name: "转到页码，第 1 / 5 页" }),
  ).toBeVisible();
  await menuBack(desktop.app, page);
  await expect(page.locator(".oi-reader")).toHaveCount(1);
  await clickMenu(desktop.app, "返回文献库");
  await expect(page.locator(".oi-reader")).toHaveCount(0);
});

const emptySentence = "这篇论文还没有译文。可以先读原文文字层";
const oldEmptySentence = "本阶段暂不提供译文，请先阅读原文。";

function emptyState(page: Page): ReturnType<Page["getByText"]> {
  return page.getByText(emptySentence, { exact: true });
}

async function columnScroll(page: Page): Promise<number> {
  const value: unknown = await page.evaluate(
    "(() => { const node = document.querySelector('.oi-reader-column'); return node === null ? -1 : node.scrollTop; })()",
  );
  if (typeof value !== "number") throw new Error("column scroll");
  return value;
}

function contrastColumn(page: Page): ReturnType<Page["locator"]> {
  return page
    .locator(".oi-reader-panes > .oi-reader-pane")
    .nth(0)
    .locator(".oi-reader-column");
}

function contrastEmpty(page: Page): ReturnType<Page["locator"]> {
  return page
    .locator(".oi-reader-panes > .oi-reader-pane")
    .nth(1)
    .locator(".oi-reader-view-empty");
}

async function columnInert(page: Page): Promise<boolean> {
  const value: unknown = await page.evaluate(
    "(() => { const column = document.querySelector('.oi-reader-column'); return column !== null && column.closest('[inert]') !== null; })()",
  );
  if (typeof value !== "boolean") throw new Error("column inert");
  return value;
}

async function openSample(
  app: ElectronApplication,
  page: Page,
  pageCount: number,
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

async function openGoTo(app: ElectronApplication, page: Page): Promise<void> {
  await page.keyboard.press("Control+g");
  const opened = await textboxAppeared(page);
  notePath("转到页码", opened ? "accelerator" : "menu click");
  if (!opened) await clickMenu(app, "转到页码…");
  await expect(page.getByRole("textbox")).toBeFocused();
}

async function menuBack(app: ElectronApplication, page: Page): Promise<void> {
  const label = page.getByRole("button", { name: /转到页码/ });
  const before = await label.innerText();
  await page.keyboard.press("Alt+ArrowLeft");
  const moved = await labelMoved(label, before);
  notePath("后退", moved ? "accelerator" : "menu click");
  if (!moved) await clickMenu(app, "后退");
}

function notePath(
  action: string,
  pathName: "accelerator" | "menu click",
): void {
  const message = `${action}: ${pathName}`;
  console.log(message);
  test.info().annotations.push({ type: "menu-path", description: message });
}

async function textboxAppeared(page: Page): Promise<boolean> {
  try {
    await expect
      .poll(async () => page.getByRole("textbox").count(), { timeout: 1_000 })
      .toBeGreaterThan(0);
    return true;
  } catch {
    return false;
  }
}

async function labelMoved(
  label: ReturnType<Page["getByRole"]>,
  before: string,
): Promise<boolean> {
  try {
    await expect
      .poll(
        async () => {
          if ((await label.count()) === 0) return "gone";
          return (await label.innerText()) === before ? "same" : "changed";
        },
        { timeout: 1_000 },
      )
      .not.toBe("same");
    return true;
  } catch {
    return false;
  }
}

async function barFont(page: Page): Promise<string> {
  const value: unknown = await page.evaluate(
    "(() => getComputedStyle(document.querySelector('.oi-reader-bar h1')).fontSize)()",
  );
  if (typeof value !== "string") throw new Error("title font");
  return value;
}

async function zoomText(page: Page): Promise<string> {
  const value: unknown = await page.evaluate(
    "(() => { const node = document.querySelector('.oi-reader-zoom'); return node === null ? '' : node.textContent; })()",
  );
  if (typeof value !== "string") throw new Error("zoom text");
  return value;
}

async function canvasCssWidth(page: Page): Promise<number> {
  const value: unknown = await page.evaluate(
    "(() => { const canvas = document.querySelector('.oi-reader-column canvas'); return canvas === null ? 0 : Number.parseFloat(canvas.style.width); })()",
  );
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new Error("canvas width");
  }
  return value;
}

async function windowZoom(app: ElectronApplication): Promise<number> {
  const value: unknown = await app.evaluate(({ BrowserWindow }) => {
    return BrowserWindow.getAllWindows()[0]?.webContents.getZoomFactor();
  });
  if (typeof value !== "number") throw new Error("zoom factor");
  return value;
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

const canvasReportSource =
  '(() => { const column = document.querySelector(".oi-reader-column"); const view = column.getBoundingClientRect(); const visible = []; const kept = []; for (const article of column.querySelectorAll("article")) { const box = article.getBoundingClientRect(); const page = Number(article.getAttribute("data-page")); if (Math.min(box.bottom, view.bottom) > Math.max(box.top, view.top)) visible.push(page); if (article.querySelector("canvas")) kept.push(page); } return { pageCount: column.querySelectorAll("article").length, visible, kept }; })()';

async function canvasReport(page: Page): Promise<CanvasReport> {
  const value: unknown = await page.evaluate(canvasReportSource);
  if (!isReport(value)) throw new Error("canvas report");
  return value;
}

function isReport(value: unknown): value is CanvasReport {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as CanvasReport).pageCount === "number" &&
    Array.isArray((value as CanvasReport).visible) &&
    Array.isArray((value as CanvasReport).kept)
  );
}

type CanvasReport = { pageCount: number; visible: number[]; kept: number[] };

function expectWindow(report: CanvasReport, pageCount: number): void {
  expect(report.pageCount).toBe(pageCount);
  expect(report.visible.length).toBeGreaterThan(0);
  expect(report.kept.length).toBeGreaterThan(0);
  const first = Math.min(...report.visible);
  const last = Math.max(...report.visible);
  expect(report.kept).toEqual(keptRange(first, last, pageCount));
}

function pastFirst(report: CanvasReport): boolean {
  if (report.visible.length === 0 || report.kept.length === 0) return false;
  const first = Math.min(...report.visible);
  const last = Math.max(...report.visible);
  const expected = keptRange(first, last, report.pageCount);
  return (
    report.pageCount === 25 &&
    first > 1 &&
    report.kept.length === expected.length &&
    report.kept.every((page, index) => page === expected[index])
  );
}

function keptRange(first: number, last: number, pageCount: number): number[] {
  const low = Math.max(1, first - 2);
  const high = Math.min(pageCount, last + 2);
  const pages: number[] = [];
  for (let page = low; page <= high; page += 1) pages.push(page);
  return pages;
}
