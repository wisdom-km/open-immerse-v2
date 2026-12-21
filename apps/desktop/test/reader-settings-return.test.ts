// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement, useEffect, type ReactElement } from "react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@oi/feature-library/app", () => ({
  LibraryApp(props: { readonly onOpen: (id: string) => void }): ReactElement {
    return createElement(
      "button",
      {
        type: "button",
        "data-library": "open",
        onClick: () => {
          props.onOpen("paper");
        },
      },
      "打开论文",
    );
  },
}));

vi.mock("@oi/feature-reader/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@oi/feature-reader/ui")>();
  return {
    ...actual,
    ReaderScreen(props: {
      readonly onOpenSettings?: (() => void) | undefined;
    }): ReactElement {
      useEffect(() => {
        const node = document.querySelector(".oi-reader-column");
        if (node instanceof HTMLElement) {
          node.scrollTop = 938;
        }
      }, []);
      return createElement(
        "div",
        { className: "oi-reader" },
        createElement(
          "div",
          { className: "oi-reader-column", "data-reader-scroll": "open" },
          createElement(
            "button",
            {
              type: "button",
              onClick: () => {
                props.onOpenSettings?.();
              },
            },
            "去设置",
          ),
        ),
      );
    },
  };
});

afterEach(() => {
  cleanup();
  delete (window as unknown as { oi?: unknown }).oi;
});

it("keeps the reader column laid out and scrolled while settings are open", async () => {
  const host = window as unknown as {
    oi?: {
      readonly settings: {
        getParseServiceStatus: () => Promise<{
          readonly ok: true;
          readonly value: { readonly state: "unconfigured" };
        }>;
        saveParseService: () => Promise<{
          readonly ok: true;
          readonly value: { readonly state: "configured" };
        }>;
      };
    };
  };
  host.oi = {
    settings: {
      getParseServiceStatus: () =>
        Promise.resolve({
          ok: true as const,
          value: { state: "unconfigured" as const },
        }),
      saveParseService: () =>
        Promise.resolve({
          ok: true as const,
          value: { state: "configured" as const },
        }),
    },
  };
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(screen.getByRole("button", { name: "打开论文" }));
  const reader = readerNode();
  expect(reader.scrollTop).toBe(938);
  fireEvent.click(screen.getByRole("button", { name: "去设置" }));
  expect(await screen.findByRole("heading", { name: "AI 服务" })).toBeTruthy();
  const under = reader.parentElement?.parentElement;
  expect(under?.classList.contains("oi-under-settings")).toBe(true);
  expect(under?.hasAttribute("hidden")).toBe(false);
  expect(under?.hasAttribute("inert")).toBe(true);
  expect(reader.scrollTop).toBe(938);
  reader.scrollTop = 0;
  fireEvent.click(screen.getByRole("button", { name: "返回" }));
  expect(under?.classList.contains("oi-under-settings")).toBe(false);
  expect(under?.hasAttribute("inert")).toBe(false);
  expect(reader.scrollTop).toBe(938);
});

function readerNode(): HTMLElement {
  const node = document.querySelector("[data-reader-scroll]");
  if (!(node instanceof HTMLElement)) {
    throw new Error("reader");
  }
  return node;
}
