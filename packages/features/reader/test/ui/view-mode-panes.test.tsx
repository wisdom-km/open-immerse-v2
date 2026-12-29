// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import {
  ERROR_TITLE,
  MISSING_DOCUMENT,
  VIEW_EMPTY_COPY,
} from "../../src/ui/copy.js";
import type { ReaderClient } from "../../src/ui/reader-client.js";
import { ReaderScreen } from "../../src/ui/reader-screen.js";
import type { ReaderNav } from "../../src/ui/use-bound-nav.js";

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

it("keeps one page column, page, history, and zoom across modes", async () => {
  const seen = { opens: 0, writes: 0 };
  let nav: ReaderNav | undefined;
  const view = render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client(seen)}
      onLeave={() => undefined}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(shownMode()).toBe("原文");
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  expect(spokenZoom()).toBe("");
  act(() => {
    nav?.zoomIn();
  });
  const zoomed = spokenZoom();
  expect(zoomed).toBe("110%");
  vi.useFakeTimers();
  layOut(2);
  jump("3");
  expect(pageText()).toBe("第 3 / 3 页");
  expect(screen.queryByRole("button", { name: "后退" })).toBeNull();
  expect(screen.queryByRole("button", { name: "前进" })).toBeNull();
  expect(screen.queryByRole("radiogroup", { name: "栏位" })).toBeNull();
  const column = pageColumn();
  const main = document.querySelector(".oi-reader-main");
  const writes = seen.writes;
  expect(seen.opens).toBe(1);
  for (const step of [
    ["对照", "viewContrast"],
    ["译文", "viewTranslation"],
    ["原文", "viewOriginal"],
  ] as const) {
    act(() => {
      nav?.[step[1]]();
    });
    expect(shownMode()).toBe(step[0]);
    expect(pageColumn()).toBe(column);
    expect(document.querySelector(".oi-reader-main")).toBe(main);
    expect(document.querySelectorAll(".oi-reader-main")).toHaveLength(1);
    expect(pageText()).toBe("第 3 / 3 页");
    expect(spokenZoom()).toBe(zoomed);
    expect(seen.opens).toBe(1);
    expect(seen.writes).toBe(writes);
  }
  expect(screen.queryByText(VIEW_EMPTY_COPY)).toBeNull();
  act(() => {
    nav?.back();
  });
  paintFrame();
  expect(pageText()).toBe("第 2 / 3 页");
  expect(pageColumn()).toBe(column);
  expect(spokenZoom()).toBe(zoomed);
  expect(seen.writes).toBe(writes);
  act(() => {
    nav?.forward();
  });
  paintFrame();
  expect(pageText()).toBe("第 3 / 3 页");
  expect(pageColumn()).toBe(column);
  expect(seen.opens).toBe(1);
  expect(seen.writes).toBe(writes);
  const probe = document.createElement("button");
  probe.textContent = "页内";
  column.appendChild(probe);
  probe.focus();
  act(() => {
    nav?.viewTranslation();
  });
  expect(shownMode()).toBe("译文");
  expect(pageColumn()).toBe(column);
  expect(column.isConnected).toBe(true);
  expect(column.closest("[inert]")).toBeTruthy();
  expect(column.contains(document.activeElement)).toBe(false);
  expect(pageText()).toBe("第 3 / 3 页");
  expect(spokenZoom()).toBe(zoomed);
  expect(seen.opens).toBe(1);
  expect(seen.writes).toBe(writes);
  const link = screen.getByRole("link", { name: "切到原文（Ctrl+1）" });
  link.focus();
  act(() => {
    nav?.viewOriginal();
  });
  expect(link.isConnected).toBe(false);
  expect(document.activeElement?.closest("[data-view-mode-return]")).toBeNull();
  expect(shownMode()).toBe("原文");
  expect(screen.queryByText(VIEW_EMPTY_COPY)).toBeNull();
  expect(pageText()).toBe("第 3 / 3 页");
  expect(seen.opens).toBe(1);
  expect(seen.writes).toBe(writes);
  vi.useRealTimers();
  const stored = localStorage.length;
  act(() => {
    nav?.viewTranslation();
  });
  view.rerender(
    <ReaderScreen
      id="other"
      title="Other"
      client={client(seen)}
      onLeave={() => undefined}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(shownMode()).toBe("原文");
  expect(localStorage.length).toBe(stored);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  expect(seen.opens).toBe(2);
});

it("keeps page 3 when a clipped translation column fires scrollend", async () => {
  const seen = { opens: 0, writes: 0 };
  let nav: ReaderNav | undefined;
  render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client(seen)}
      onLeave={() => undefined}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  vi.useFakeTimers();
  layOut(2);
  jump("3");
  layOut(3);
  act(() => {
    pageColumn().dispatchEvent(new Event("scrollend", { bubbles: true }));
  });
  expect(pageText()).toBe("第 3 / 3 页");
  act(() => {
    nav?.viewTranslation();
  });
  expect(shownMode()).toBe("译文");
  act(() => {
    clipColumn();
    pageColumn().dispatchEvent(new Event("scrollend", { bubbles: true }));
  });
  expect(pageText()).toBe("第 3 / 3 页");
  expect(
    screen.getByRole("button", { name: "转到页码，第 3 / 3 页" }),
  ).toBeTruthy();
  expect(seen.opens).toBe(1);
  vi.useRealTimers();
});

it("reports the slot when the reader opens and when the slot changes", async () => {
  const reported: string[] = [];
  const onReportView = (mode: string): void => {
    reported.push(mode);
  };
  let nav: ReaderNav | undefined;
  const seen = { opens: 0, writes: 0 };
  const view = render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client(seen)}
      onLeave={() => undefined}
      onReportView={onReportView}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(reported).toEqual(["original"]);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  act(() => {
    nav?.viewContrast();
  });
  act(() => {
    nav?.viewTranslation();
  });
  fireEvent.click(screen.getByRole("link", { name: "切到原文（Ctrl+1）" }));
  if (nav === undefined) throw new Error("nav");
  nav.viewContrast();
  expect(reported).toEqual([
    "original",
    "contrast",
    "translation",
    "original",
    "contrast",
  ]);
  view.rerender(
    <ReaderScreen
      id="next"
      title="Next"
      client={client(seen)}
      onLeave={() => undefined}
      onReportView={onReportView}
    />,
  );
  expect(reported.at(-1)).toBe("original");
  expect(screen.queryByRole("radiogroup", { name: "栏位" })).toBeNull();
  expect(await screen.findByRole("heading", { name: "Next" })).toBeTruthy();
});

it("reports the same slot again when the view command repeats", async () => {
  const reported: string[] = [];
  let nav: ReaderNav | undefined;
  const seen = { opens: 0, writes: 0 };
  render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client(seen)}
      onLeave={() => undefined}
      onReportView={(mode) => {
        reported.push(mode);
      }}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(reported).toEqual(["original"]);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  if (nav === undefined) throw new Error("nav");
  const bound = nav;
  act(() => {
    bound.viewContrast();
  });
  act(() => {
    bound.viewContrast();
  });
  expect(reported).toEqual(["original", "contrast", "contrast"]);
  expect(screen.queryByRole("radiogroup", { name: "栏位" })).toBeNull();
});

it("does not replace loading or an error with the empty state", async () => {
  let release: ((value: { ok: true }) => void) | undefined;
  const pending = new Promise<{ ok: true }>((resolve) => {
    release = resolve;
  });
  let nav: ReaderNav | undefined;
  const view = render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client({ opens: 0, writes: 0 }, { openDocument: () => pending })}
      onLeave={() => undefined}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(screen.queryByText(VIEW_EMPTY_COPY)).toBeNull();
  act(() => {
    nav?.viewTranslation();
  });
  expect(screen.queryByText(VIEW_EMPTY_COPY)).toBeNull();
  expect(document.querySelector(".oi-reader-column")).toBeNull();
  release?.({ ok: true });
  expect(await screen.findByText(VIEW_EMPTY_COPY)).toBeTruthy();
  view.rerender(
    <ReaderScreen
      id="missing"
      title="Missing"
      client={client(
        { opens: 0, writes: 0 },
        {
          openDocument: () => Promise.resolve({ ok: false, code: "not_found" }),
        },
      )}
      onLeave={() => undefined}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(await screen.findByText(ERROR_TITLE)).toBeTruthy();
  expect(screen.getByText(MISSING_DOCUMENT)).toBeTruthy();
  act(() => {
    nav?.viewContrast();
  });
  expect(screen.getByText(ERROR_TITLE)).toBeTruthy();
  expect(screen.queryByText(VIEW_EMPTY_COPY)).toBeNull();
});

function shownMode(): "原文" | "对照" | "译文" {
  if (screen.queryByText(VIEW_EMPTY_COPY) === null) return "原文";
  const column = document.querySelector(".oi-reader-column");
  return column?.closest("[inert]") ? "译文" : "对照";
}

function spokenZoom(): string {
  return document.querySelector(".oi-reader-zoom")?.textContent ?? "";
}

function pageText(): string | null {
  return screen.getByRole("button", { name: /转到页码/ }).textContent;
}

function jump(value: string): void {
  fireEvent.click(screen.getByRole("button", { name: /转到页码/ }));
  const field = screen.getByRole("textbox");
  fireEvent.change(field, { target: { value } });
  fireEvent.keyDown(field, { key: "Enter" });
  paintFrame();
}

function paintFrame(): void {
  act(() => {
    vi.advanceTimersToNextFrame();
  });
}

function layOut(winner: number): void {
  const node = pageColumn();
  Object.defineProperties(node, {
    clientWidth: { configurable: true, value: 100 },
    clientHeight: { configurable: true, value: 100 },
  });
  node.getBoundingClientRect = () => box(0, 100);
  for (const article of node.querySelectorAll("article")) {
    const page = Number(article.getAttribute("data-page"));
    article.getBoundingClientRect = () => box(0, page === winner ? 80 : 20);
  }
}

function clipColumn(): void {
  const node = pageColumn();
  Object.defineProperties(node, {
    clientWidth: { configurable: true, value: 1 },
    clientHeight: { configurable: true, value: 1 },
  });
  node.getBoundingClientRect = () => ({
    top: 40,
    bottom: 41,
    left: 0,
    right: 1,
    width: 1,
    height: 1,
    x: 0,
    y: 40,
    toJSON() {
      return {};
    },
  });
  for (const article of node.querySelectorAll("article")) {
    const page = Number(article.getAttribute("data-page"));
    article.getBoundingClientRect = () => box(0, page === 1 ? 80 : 20);
  }
}

function box(top: number, bottom: number): DOMRect {
  return {
    top,
    bottom,
    left: 0,
    right: 100,
    width: 100,
    height: bottom - top,
    x: 0,
    y: top,
    toJSON() {
      return {};
    },
  };
}

function pageColumn(): HTMLElement {
  const node = document.querySelector(".oi-reader-column");
  if (!(node instanceof HTMLElement)) {
    throw new Error("column");
  }
  return node;
}

function client(
  seen: { opens: number; writes: number },
  over: Partial<ReaderClient> = {},
): ReaderClient {
  return {
    openDocument() {
      seen.opens += 1;
      return Promise.resolve({ ok: true as const });
    },
    bind(id) {
      return Promise.resolve({
        ok: true as const,
        id,
        assetId: "asset",
        generation: 1,
      });
    },
    readPage(id, generation) {
      return Promise.resolve({
        ok: true as const,
        id,
        generation,
        progressPage: 1,
      });
    },
    writePage() {
      seen.writes += 1;
      return Promise.resolve();
    },
    revoke() {
      return Promise.resolve();
    },
    readParseCapabilities() {
      return Promise.resolve({
        ok: true as const,
        state: "configured" as const,
      });
    },
    openPdf() {
      return Promise.resolve({
        pageCount: 3,
        paint: () => Promise.resolve(),
        cancel: () => undefined,
        close: () => Promise.resolve(),
      });
    },
    ...over,
  };
}
