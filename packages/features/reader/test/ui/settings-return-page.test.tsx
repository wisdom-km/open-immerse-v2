// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useState, type ReactElement } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { VIEW_EMPTY_COPY } from "../../src/ui/copy.js";
import { PARSE_UNCONFIGURED_SENTENCE } from "../../src/ui/parse-degrade-copy.js";
import type { ReaderClient } from "../../src/ui/reader-client.js";
import { ReaderScreen } from "../../src/ui/reader-screen.js";
import type { ReaderNav } from "../../src/ui/use-bound-nav.js";

afterEach(() => {
  vi.useRealTimers();
  bound.current = undefined;
  cleanup();
});

it("keeps page 3 after unconfigured translation returns from settings", async () => {
  const seen = { opens: 0, writes: [] as number[] };
  render(<SettingsPath first={client(seen)} second={client(seen)} />);
  expect(await screen.findByText("第 1 / 5 页")).toBeTruthy();
  vi.useFakeTimers();
  layOut(1);
  jump("3");
  paintFrame();
  expect(pageButton()).toBe("转到页码，第 3 / 5 页");
  expect(liveStatus()).toBe("第 3 / 5 页");
  const column = pageColumn();
  const scrolled = 240;
  column.scrollTop = scrolled;
  act(() => {
    bound.current?.viewTranslation();
  });
  expect(screen.getByText(VIEW_EMPTY_COPY)).toBeTruthy();
  expect(screen.getByText(PARSE_UNCONFIGURED_SENTENCE)).toBeTruthy();
  expect(pageButton()).toBe("转到页码，第 3 / 5 页");
  fireEvent.click(screen.getByRole("link", { name: "去设置" }));
  expect(screen.getByRole("button", { name: "返回" })).toBeTruthy();
  expect(column.closest("[inert]")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "返回" }));
  expect(column.isConnected).toBe(true);
  expect(pageColumn()).toBe(column);
  expect(screen.getByText(VIEW_EMPTY_COPY)).toBeTruthy();
  expect(pageButton()).toBe("转到页码，第 3 / 5 页");
  column.scrollTop = scrolled;
  layOut(1);
  act(() => {
    column.dispatchEvent(new Event("scrollend", { bubbles: true }));
  });
  expect(pageButton()).toBe("转到页码，第 3 / 5 页");
  expect(liveStatus()).toBe("第 3 / 5 页");
  expect(column.scrollTop).toBe(scrolled);
  expect(seen.opens).toBe(1);
  expect(seen.writes).toEqual([]);
  vi.useRealTimers();
});

function SettingsPath(props: {
  readonly first: ReaderClient;
  readonly second: ReaderClient;
}): ReactElement {
  const [settings, setSettings] = useState(false);
  const [client, setClient] = useState(props.first);
  return (
    <>
      <div inert={settings ? true : undefined}>
        <ReaderScreen
          id="paper"
          title="Paper"
          client={client}
          onLeave={() => undefined}
          onBindNav={(next) => {
            bound.current = next;
          }}
          onOpenSettings={() => {
            setSettings(true);
          }}
        />
      </div>
      {settings ? (
        <button
          type="button"
          onClick={() => {
            setClient(props.second);
            setSettings(false);
          }}
        >
          返回
        </button>
      ) : null}
    </>
  );
}

const bound: { current: ReaderNav | undefined } = { current: undefined };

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

function pageButton(): string {
  return (
    screen
      .getByRole("button", { name: /转到页码/ })
      .getAttribute("aria-label") ?? ""
  );
}

function liveStatus(): string {
  return document.querySelector(".oi-reader-live")?.textContent ?? "";
}

function client(seen: { opens: number; writes: number[] }): ReaderClient {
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
    writePage(_id, _generation, page) {
      seen.writes.push(page);
      return Promise.resolve();
    },
    revoke() {
      return Promise.resolve();
    },
    readParseCapabilities() {
      return Promise.resolve({
        ok: true as const,
        state: "unconfigured" as const,
      });
    },
    openPdf() {
      return Promise.resolve({
        pageCount: 5,
        paint: () => Promise.resolve(),
        cancel: () => undefined,
        close: () => Promise.resolve(),
      });
    },
  };
}
