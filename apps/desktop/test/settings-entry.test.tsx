// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement, useEffect, type ReactElement } from "react";
import { afterEach, expect, it, vi } from "vitest";

import {
  openSettingsEvent,
  viewTermsEvent,
} from "../src/renderer/shell-events.js";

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
          node.scrollTop = 48;
        }
      }, []);
      return createElement(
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
      );
    },
  };
});

afterEach(() => {
  cleanup();
  delete (window as unknown as { oi?: unknown }).oi;
});

it("opens settings over the current screen and restores the reading position", async () => {
  const host = window as unknown as {
    oi?: {
      readonly settings: {
        getAiServiceStatus: () => Promise<{
          readonly ok: true;
          readonly value: {
            readonly multimodal: "unconfigured";
            readonly translation: "unconfigured";
          };
        }>;
        listEgressDestinations: () => Promise<{
          readonly ok: true;
          readonly value: readonly [];
        }>;
        onEgressConsentRequired: () => () => void;
      };
    };
  };
  host.oi = {
    settings: {
      getAiServiceStatus: () =>
        Promise.resolve({
          ok: true as const,
          value: {
            multimodal: "unconfigured" as const,
            translation: "unconfigured" as const,
          },
        }),
      listEgressDestinations: () =>
        Promise.resolve({ ok: true as const, value: [] }),
      onEgressConsentRequired: () => () => undefined,
    },
  };
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  window.dispatchEvent(new Event(openSettingsEvent));
  expect(await screen.findByRole("heading", { name: "AI 服务" })).toBeTruthy();
  expect(library().hidden).toBe(true);
  window.dispatchEvent(new Event(viewTermsEvent));
  expect(screen.queryByRole("complementary", { name: "侧栏" })).toBeNull();
  expect(screen.queryByRole("button", { name: "术语" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "返回" }));
  expect(screen.queryByRole("heading", { name: "AI 服务" })).toBeNull();
  expect(library().hidden).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "打开论文" }));
  const reader = readerNode();
  expect(reader.scrollTop).toBe(48);
  fireEvent.click(screen.getByRole("button", { name: "去设置" }));
  expect(await screen.findByRole("heading", { name: "AI 服务" })).toBeTruthy();
  expect(reader.isConnected).toBe(true);
  expect(reader.hidden).toBe(false);
  expect(reader.parentElement?.hidden).toBe(false);
  expect(reader.parentElement?.classList.contains("oi-under-settings")).toBe(
    true,
  );
  expect(reader.parentElement?.hasAttribute("inert")).toBe(true);
  expect(reader.scrollTop).toBe(48);
  fireEvent.click(screen.getByRole("button", { name: "返回" }));
  expect(reader.parentElement?.classList.contains("oi-under-settings")).toBe(
    false,
  );
  expect(reader.parentElement?.hasAttribute("inert")).toBe(false);
  expect(reader.scrollTop).toBe(48);
});

function library(): HTMLElement {
  const node = document.querySelector("[data-library]");
  const host = node?.parentElement;
  if (!(host instanceof HTMLElement)) {
    throw new Error("library");
  }
  return host;
}

function readerNode(): HTMLElement {
  const node = document.querySelector("[data-reader-scroll]");
  if (!(node instanceof HTMLElement)) {
    throw new Error("reader");
  }
  return node;
}
