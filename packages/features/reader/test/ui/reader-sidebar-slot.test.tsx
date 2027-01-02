// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useState, type ReactElement } from "react";
import { afterEach, expect, it } from "vitest";

import { SIDEBAR_TOGGLE_LABEL, VIEW_EMPTY_COPY } from "../../src/ui/copy.js";
import type { ReaderClient } from "../../src/ui/reader-client.js";
import { ReaderScreen } from "../../src/ui/reader-screen.js";
import type { TranslationPort } from "../../src/ui/translation-types.js";
import type {
  ReaderJumpHandle,
  ReaderNav,
} from "../../src/ui/use-bound-nav.js";

const originalWidth = window.innerWidth;

afterEach(() => {
  setViewport(originalWidth);
  cleanup();
});

it("hides the terms toggle until the outer layer provides a callback", async () => {
  render(reader());
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: SIDEBAR_TOGGLE_LABEL }),
  ).toBeNull();
  expect(document.querySelector(".oi-reader-side")).toBeNull();
  expect(document.body.textContent).not.toMatch(
    /Ctrl\+Shift\+T|⌘⇧T|⌘\\|Ctrl\+\\/,
  );
});

it("toggles a named terms button without changing the reading view", async () => {
  setViewport(1280);
  const port = fakePort();
  render(<Host client={client(port)} />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  const toggle = screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL });
  expect(toggle.tagName).toBe("BUTTON");
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(shownMode()).toBe("原文");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(shownMode()).toBe("原文");
  expect(port.starts).toBe(0);
  expect(screen.getByText("术语列表")).toBeTruthy();
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(document.querySelector(".oi-reader-side")).toBeNull();
  expect(document.activeElement).toBe(toggle);
});

it("docks a 340px sidebar on the right in every reading view", async () => {
  setViewport(1280);
  let nav: ReaderNav | undefined;
  render(
    <Host
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL }));
  for (const mode of [
    "viewOriginal",
    "viewContrast",
    "viewTranslation",
  ] as const) {
    act(() => {
      nav?.[mode]();
    });
    const side = sidebar();
    expect(side.getAttribute("data-sidebar-mode")).toBe("dock");
    expect(side.style.width).toBe("340px");
    expect(side.parentElement?.lastElementChild).toBe(side);
    expect(
      document.querySelector(".oi-reader-stage-main")?.contains(side),
    ).toBe(false);
  }
});

it("covers the translation pane on a narrow window and restores focus on Escape", async () => {
  setViewport(1024);
  render(<Host />);
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  const toggle = screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL });
  fireEvent.click(toggle);
  const side = sidebar();
  expect(side.getAttribute("data-sidebar-mode")).toBe("overlay");
  expect(side.style.position).toBe("absolute");
  expect(side.style.width).toBe("340px");
  expect(document.activeElement).toBe(side);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(document.querySelector(".oi-reader-side")).toBeNull();
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(document.activeElement).toBe(toggle);
});

it("cycles F6 through visible regions and skips a closed sidebar", async () => {
  setViewport(1280);
  let nav: ReaderNav | undefined;
  render(
    <Host
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  fireEvent.keyDown(window, { key: "F6" });
  expect(region()).toBe("toolbar");
  fireEvent.keyDown(window, { key: "F6" });
  expect(region()).toBe("pdf");
  fireEvent.keyDown(window, { key: "F6" });
  expect(region()).toBe("toolbar");
  act(() => {
    nav?.viewContrast();
  });
  fireEvent.keyDown(window, { key: "F6" });
  expect(region()).toBe("pdf");
  fireEvent.keyDown(window, { key: "F6" });
  expect(region()).toBe("translation");
  fireEvent.keyDown(window, { key: "F6" });
  expect(region()).toBe("toolbar");
  fireEvent.click(screen.getByRole("button", { name: SIDEBAR_TOGGLE_LABEL }));
  regionNode("toolbar").focus();
  fireEvent.keyDown(window, { key: "F6" });
  expect(region()).toBe("pdf");
  fireEvent.keyDown(window, { key: "F6" });
  expect(region()).toBe("translation");
  fireEvent.keyDown(window, { key: "F6" });
  expect(region()).toBe("sidebar");
  fireEvent.keyDown(window, { key: "F6", shiftKey: true });
  expect(region()).toBe("translation");
});

it("jumps to a page and returns to the previous place", async () => {
  let jump: ReaderJumpHandle | undefined;
  let nav: ReaderNav | undefined;
  render(
    <Host
      sidebar={false}
      onBindJump={(next) => {
        jump = next;
      }}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  act(() => {
    jump?.jumpToAnchor({ page: 3, blockId: "b1" });
  });
  expect(screen.getByRole("button", { name: /转到页码/ }).textContent).toBe(
    "第 3 / 3 页",
  );
  expect(
    document
      .querySelector("[data-page='3']")
      ?.classList.contains("oi-reader-anchor-hit"),
  ).toBe(true);
  act(() => {
    jump?.back();
  });
  expect(screen.getByRole("button", { name: /转到页码/ }).textContent).toBe(
    "第 1 / 3 页",
  );
  act(() => {
    nav?.jumpToPage(2);
  });
  expect(screen.getByRole("button", { name: /转到页码/ }).textContent).toBe(
    "第 2 / 3 页",
  );
  act(() => {
    nav?.back();
  });
  expect(screen.getByRole("button", { name: /转到页码/ }).textContent).toBe(
    "第 1 / 3 页",
  );
});

function Host(props: {
  readonly client?: ReaderClient;
  readonly sidebar?: boolean;
  readonly onBindNav?: (nav: ReaderNav | undefined) => void;
  readonly onBindJump?: (handle: ReaderJumpHandle | undefined) => void;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const sidebar = props.sidebar !== false;
  return (
    <ReaderScreen
      id="paper"
      title="Paper"
      client={props.client ?? client()}
      onLeave={() => undefined}
      onBindNav={props.onBindNav}
      onBindJump={props.onBindJump}
      sidebarOpen={sidebar ? open : undefined}
      onToggleSidebar={
        sidebar
          ? () => {
              setOpen((value) => !value);
            }
          : undefined
      }
      sidebarContent={<p>术语列表</p>}
    />
  );
}

function reader(): ReactElement {
  return (
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client()}
      onLeave={() => undefined}
    />
  );
}

function shownMode(): "原文" | "对照" | "译文" {
  if (screen.queryByText(VIEW_EMPTY_COPY) === null) return "原文";
  const column = document.querySelector(".oi-reader-column");
  return column?.closest("[inert]") ? "译文" : "对照";
}

function sidebar(): HTMLElement {
  const node = document.querySelector(".oi-reader-side");
  if (!(node instanceof HTMLElement)) {
    throw new Error("sidebar");
  }
  return node;
}

function region(): string | null {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) {
    return null;
  }
  return (
    active.getAttribute("data-reader-region") ??
    active
      .closest("[data-reader-region]")
      ?.getAttribute("data-reader-region") ??
    null
  );
}

function regionNode(id: string): HTMLElement {
  const node = document.querySelector(`[data-reader-region="${id}"]`);
  if (!(node instanceof HTMLElement)) {
    throw new Error(id);
  }
  return node;
}

function setViewport(width: number): void {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
  window.dispatchEvent(new Event("resize"));
}

function fakePort(): TranslationPort & { starts: number } {
  const port: TranslationPort & { starts: number } = {
    starts: 0,
    getBlocks() {
      return Promise.resolve({ ok: true as const, blocks: [] });
    },
    startDocument() {
      port.starts += 1;
      return Promise.resolve({ ok: true as const, jobId: "job" });
    },
    cancelDocument() {
      return Promise.resolve({ ok: true as const });
    },
    retranslateBlock() {
      return Promise.resolve({ ok: true as const });
    },
    onProgress() {
      return () => undefined;
    },
    onBlockChanged() {
      return () => undefined;
    },
  };
  return port;
}

function client(translation?: TranslationPort): ReaderClient {
  return {
    openDocument() {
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
    ...(translation === undefined ? {} : { translation }),
  };
}
