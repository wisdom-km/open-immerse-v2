// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createElement, useEffect, useState, type ReactElement } from "react";
import { afterEach, expect, it, vi } from "vitest";

import type { ReaderClient } from "@oi/feature-reader/ui";

import { PARSE_UNCONFIGURED_SENTENCE } from "../../../packages/features/reader/src/ui/parse-degrade-copy.js";

const opens = { count: 0 };

vi.mock("@oi/feature-library/app", () => ({
  LibraryApp(props: { readonly onOpen: (id: string) => void }): ReactElement {
    return createElement(
      "button",
      {
        type: "button",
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
      readonly client: ReaderClient;
      readonly onOpenSettings?: (() => void) | undefined;
    }): ReactElement {
      const [sentence, setSentence] = useState("");
      useEffect(() => {
        opens.count += 1;
        void props.client.openDocument("paper");
      }, []);
      useEffect(() => {
        let live = true;
        void props.client.readParseCapabilities().then((view) => {
          if (!live) {
            return;
          }
          setSentence(
            view.ok && view.state === "unconfigured"
              ? PARSE_UNCONFIGURED_SENTENCE
              : "",
          );
        });
        return () => {
          live = false;
        };
      }, [props.client]);
      return createElement(
        "div",
        {
          className: "oi-reader-column",
          "data-reader-open": String(opens.count),
        },
        createElement("p", null, sentence),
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
  opens.count = 0;
  delete (window as unknown as { oi?: unknown }).oi;
});

it("clears the unconfigured hint after saving AI service without reopening the document", async () => {
  const status = {
    multimodal: "unconfigured" as "configured" | "unconfigured",
    translation: "unconfigured" as "configured" | "unconfigured",
  };
  const openDocument = vi.fn(() =>
    Promise.resolve({ ok: true as const, value: { jobId: "job" } }),
  );
  installOi({
    status,
    openDocument,
  });
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(screen.getByRole("button", { name: "打开论文" }));
  expect(await screen.findByText(PARSE_UNCONFIGURED_SENTENCE)).toBeTruthy();
  expect(openDocument).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "去设置" }));
  expect(await screen.findByRole("heading", { name: "AI 服务" })).toBeTruthy();
  fill("页面识别");
  fireEvent.click(saveButtons()[0] ?? missingSave());
  await waitFor(() => {
    expect(status.multimodal).toBe("configured");
  });
  fill("翻译");
  fireEvent.click(saveButtons()[1] ?? missingSave());
  await waitFor(() => {
    expect(screen.getAllByText("已设置")).toHaveLength(2);
  });
  fireEvent.click(screen.getByRole("button", { name: "返回" }));
  await waitFor(() => {
    expect(screen.queryByText(PARSE_UNCONFIGURED_SENTENCE)).toBeNull();
  });
  expect(openDocument).toHaveBeenCalledTimes(1);
  expect(opens.count).toBe(1);
  expect(
    document
      .querySelector("[data-reader-open]")
      ?.getAttribute("data-reader-open"),
  ).toBe("1");
});

function installOi(input: {
  readonly status: {
    multimodal: "configured" | "unconfigured";
    translation: "configured" | "unconfigured";
  };
  readonly openDocument: () => Promise<{
    readonly ok: true;
    readonly value: { readonly jobId: string };
  }>;
}): void {
  const host = window as unknown as { oi?: unknown };
  host.oi = {
    ingest: {
      openDocument: input.openDocument,
    },
    settings: {
      getAiServiceStatus: () =>
        Promise.resolve({
          ok: true as const,
          value: { ...input.status },
        }),
      saveAiService: (draft: { readonly capability: string }) => {
        if (draft.capability === "translation") {
          input.status.translation = "configured";
        } else {
          input.status.multimodal = "configured";
        }
        return Promise.resolve({
          ok: true as const,
          value: {
            capability: "multimodal" as const,
            vendorId: "acme",
            format: "openai-chat" as const,
            baseUrl: "https://example.test",
            modelId: "vision",
            allowedHosts: ["example.test"],
          },
        });
      },
      getEgressPromptEnabled: () =>
        Promise.resolve({ ok: true as const, value: { enabled: true } }),
      listEgressDestinations: () =>
        Promise.resolve({ ok: true as const, value: [] }),
      onEgressConsentRequired: () => () => undefined,
    },
    diagnostics: {
      getState: () =>
        Promise.resolve({
          ok: true as const,
          value: {
            debugEnabled: false,
            logName: "调试日志",
            revealLabel: "在文件管理器中显示",
          },
        }),
    },
  };
}

function fill(title: string): void {
  const form = screen.getByRole("form", { name: title });
  setField(form, "服务商", "acme");
  const format = form.querySelector("select");
  if (!(format instanceof HTMLSelectElement)) {
    throw new Error("format");
  }
  fireEvent.change(format, { target: { value: "openai-chat" } });
  setField(form, "基础地址", "https://example.test");
  setField(form, "模型", "vision");
  setField(form, "允许的主机", "example.test");
  setField(form, "密钥", "oitest_reader_refresh_key");
}

function setField(form: HTMLElement, label: string, value: string): void {
  const field = [...form.querySelectorAll("label")].find((node) =>
    node.textContent.includes(label),
  );
  const input = field?.querySelector("input, textarea");
  if (
    !(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)
  ) {
    throw new Error(label);
  }
  fireEvent.change(input, { target: { value } });
}

function saveButtons(): HTMLButtonElement[] {
  return screen
    .getAllByRole("button", { name: "保存" })
    .filter(
      (node): node is HTMLButtonElement => node instanceof HTMLButtonElement,
    );
}

function missingSave(): HTMLButtonElement {
  throw new Error("save");
}
