// @vitest-environment happy-dom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { VIEW_EMPTY_COPY } from "../../src/ui/copy.js";
import { PARSE_UNCONFIGURED_SENTENCE } from "../../src/ui/parse-degrade-copy.js";
import type {
  ParseCapabilityView,
  ReaderClient,
} from "../../src/ui/reader-client.js";
import { ReaderScreen } from "../../src/ui/reader-screen.js";
import type { ReaderNav } from "../../src/ui/use-bound-nav.js";

afterEach(() => {
  cleanup();
});

it("AC-11 shows the unconfigured sentence only after contrast or translation", async () => {
  const gate = deferred();
  let calls = 0;
  const nav = await openReader({
    readParseCapabilities() {
      calls += 1;
      return gate.promise;
    },
  });
  expect(calls).toBe(1);
  expect(document.body.textContent).not.toContain(
    PARSE_UNCONFIGURED_SENTENCE,
  );
  expect(document.querySelector(".oi-reader-chip")).toBeNull();
  expect(document.querySelector(".oi-reader-column")).toBeTruthy();

  act(() => {
    nav.viewContrast();
  });
  expect(degradeText()).toBe("");
  expect(screen.getByText(VIEW_EMPTY_COPY)).toBeTruthy();
  expect(screen.queryByText("去设置")).toBeNull();
  expect(screen.queryByRole("button", { name: "开始翻译" })).toBeNull();

  await act(async () => {
    gate.resolve({ ok: true, state: "unconfigured" });
    await gate.promise;
  });
  expect(degradeText()).toBe(PARSE_UNCONFIGURED_SENTENCE);
  expect(degradeSlot().getAttribute("role")).toBe("status");
  expect(degradeSlot().querySelector("a, button")).toBeNull();
  expect(degradeSlot().closest("a, button")).toBeNull();
  expect(follows(copySlot(), degradeSlot())).toBe(true);
  expect(follows(degradeSlot(), originalLink())).toBe(true);
  expect(
    screen.queryByRole("link", { name: PARSE_UNCONFIGURED_SENTENCE }),
  ).toBeNull();
  expect(outsideEmpty()).toBe(false);
  expect(calls).toBe(1);

  act(() => {
    nav.viewOriginal();
  });
  expect(
    document.querySelector("[data-slot='view-mode-empty-degrade']"),
  ).toBeNull();
  expect(document.body.textContent).not.toContain(
    PARSE_UNCONFIGURED_SENTENCE,
  );
  expect(document.querySelector(".oi-reader-column")).toBeTruthy();

  act(() => {
    nav.viewTranslation();
  });
  expect(degradeText()).toBe(PARSE_UNCONFIGURED_SENTENCE);
  expect(
    document.querySelector(".oi-reader-column")?.textContent ?? "",
  ).not.toContain(PARSE_UNCONFIGURED_SENTENCE);
  expect(calls).toBe(1);
});

it.each([
  { ok: true, state: "configured" },
  { ok: false, code: "storage_corrupt" },
  { ok: false, code: "secret_unavailable" },
  { ok: false, code: "handler_threw" },
] satisfies readonly ParseCapabilityView[])(
  "AC-11 leaves the degrade slot empty for %j",
  async (view) => {
    const nav = await openReader({
      readParseCapabilities() {
        return Promise.resolve(view);
      },
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(document.body.textContent).not.toContain(
      PARSE_UNCONFIGURED_SENTENCE,
    );
    act(() => {
      nav.viewContrast();
    });
    expect(degradeText()).toBe("");
    expect(degradeSlot().getAttribute("role")).toBeNull();
    expect(screen.getByText(VIEW_EMPTY_COPY)).toBeTruthy();
    expect(document.querySelector(".oi-reader-column")).toBeTruthy();
    act(() => {
      nav.viewTranslation();
    });
    expect(degradeText()).toBe("");
    expect(screen.getByText(VIEW_EMPTY_COPY)).toBeTruthy();
    expect(document.querySelector(".oi-reader-column")).toBeTruthy();
    expect(document.body.textContent).not.toContain(
      PARSE_UNCONFIGURED_SENTENCE,
    );
    expect(document.querySelector(".oi-reader-chip")).toBeNull();
    expect(screen.queryByText("去设置")).toBeNull();
  },
);

async function openReader(over: Partial<ReaderClient>): Promise<ReaderNav> {
  let nav: ReaderNav | undefined;
  render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client(over)}
      onLeave={() => undefined}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  if (nav === undefined) throw new Error("nav");
  return nav;
}

function deferred(): {
  readonly promise: Promise<ParseCapabilityView>;
  resolve: (view: ParseCapabilityView) => void;
} {
  let resolve: (view: ParseCapabilityView) => void = () => undefined;
  const promise = new Promise<ParseCapabilityView>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function degradeText(): string {
  return degradeSlot().textContent;
}

function degradeSlot(): HTMLElement {
  return slot("view-mode-empty-degrade");
}

function copySlot(): HTMLElement {
  return slot("view-mode-empty-copy");
}

function slot(name: string): HTMLElement {
  const node = document.querySelector(`[data-slot='${name}']`);
  if (!(node instanceof HTMLElement)) throw new Error(name);
  return node;
}

function originalLink(): HTMLElement {
  const node = document.querySelector("[data-view-mode-return]");
  if (!(node instanceof HTMLElement)) throw new Error("link");
  return node;
}

function follows(before: Node, after: Node): boolean {
  return (
    (before.compareDocumentPosition(after) &
      Node.DOCUMENT_POSITION_FOLLOWING) !==
    0
  );
}

function outsideEmpty(): boolean {
  const selectors = [
    ".oi-reader-column",
    ".oi-reader-bar",
    ".oi-reader-live",
    ".oi-reader-status",
    ".oi-reader-zoom",
  ];
  return selectors.some((selector) =>
    (document.querySelector(selector)?.textContent ?? "").includes(
      PARSE_UNCONFIGURED_SENTENCE,
    ),
  );
}

function client(over: Partial<ReaderClient>): ReaderClient {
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
    ...over,
  };
}
