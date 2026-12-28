// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { subscribeEgressConsentDecision } from "../../../packages/features/reader/src/ui/egress-consent-decision.js";
import { EgressConsentHost } from "../src/renderer/egress-consent-host.js";
import { PrivacyPage } from "../src/renderer/privacy-page.js";
import type { EgressSettingsClient } from "../src/renderer/settings-client.js";
import type { EgressConsentRequired } from "../src/renderer/settings-oi.js";

afterEach(() => {
  cleanup();
  delete (window as unknown as { oi?: unknown }).oi;
});

it("stays closed until onEgressConsentRequired and focuses 不允许", async () => {
  const host = installOi();
  render(createElement(EgressConsentHost));
  expect(screen.queryByRole("dialog")).toBeNull();
  act(() => {
    host.emit(payload());
  });
  const dialog = await screen.findByRole("dialog");
  expect(dialog.getAttribute("aria-modal")).toBe("true");
  expect(screen.getByText("允许向 Acme 发送数据？")).toBeTruthy();
  expect(screen.getByText("Acme（acme）")).toBeTruthy();
  expect(screen.getByText("页面识别 — 我们渲染的页面图")).toBeTruthy();
  await waitFor(() => {
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "不允许" }),
    );
  });
});

it("answers allow, deny, and Escape without a second confirm", async () => {
  const host = installOi();
  const decisions: Array<boolean | null> = [];
  const stop = subscribeEgressConsentDecision((granted) => {
    decisions.push(granted);
  });
  render(createElement(EgressConsentHost));
  act(() => {
    host.emit(payload());
  });
  fireEvent.click(await screen.findByRole("button", { name: "允许" }));
  await waitFor(() => {
    expect(host.answer).toHaveBeenCalledWith({
      requestId: "req-1",
      granted: true,
    });
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(decisions).toEqual([true]);

  act(() => {
    host.emit(payload());
  });
  fireEvent.click(await screen.findByRole("button", { name: "不允许" }));
  await waitFor(() => {
    expect(host.answer).toHaveBeenCalledWith({
      requestId: "req-1",
      granted: false,
    });
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("button", { name: "保持开启" })).toBeNull();
  expect(screen.queryByText("关闭外发前询问？")).toBeNull();
  expect(decisions).toEqual([true, false]);

  act(() => {
    host.emit(payload());
  });
  await screen.findByRole("dialog");
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => {
    expect(host.answer).toHaveBeenCalledWith({
      requestId: "req-1",
      granted: null,
    });
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(decisions).toEqual([true, false, null]);
  stop();
});

it("queues distinct consent requests and restores deny focus", async () => {
  const host = installOi();
  render(createElement(EgressConsentHost));
  act(() => {
    host.emit(payload());
    host.emit(
      payload({ requestId: "req-2", vendorId: "beta", providerName: "Beta" }),
    );
    host.emit(payload());
  });
  expect(await screen.findByText("允许向 Acme 发送数据？")).toBeTruthy();
  expect(screen.queryByText("允许向 Beta 发送数据？")).toBeNull();
  await waitFor(() => {
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "不允许" }),
    );
  });
  fireEvent.click(screen.getByRole("button", { name: "允许" }));
  await waitFor(() => {
    expect(host.answer).toHaveBeenCalledWith({
      requestId: "req-1",
      granted: true,
    });
  });
  expect(await screen.findByText("允许向 Beta 发送数据？")).toBeTruthy();
  expect(screen.queryByText("允许向 Acme 发送数据？")).toBeNull();
  await waitFor(() => {
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "不允许" }),
    );
  });
  fireEvent.click(screen.getByRole("button", { name: "不允许" }));
  await waitFor(() => {
    expect(host.answer).toHaveBeenCalledWith({
      requestId: "req-2",
      granted: false,
    });
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(host.answer).toHaveBeenCalledTimes(2);
});

it("closes only the top consent dialog when Escape hits stacked confirms", async () => {
  const host = installOi();
  render(
    createElement(
      "div",
      null,
      createElement(PrivacyPage, { client: privacyClient() }),
      createElement(EgressConsentHost),
    ),
  );
  fireEvent.click(await screen.findByRole("button", { name: "撤回同意" }));
  expect(await screen.findByText("撤回对 Acme 的同意？")).toBeTruthy();
  act(() => {
    host.emit(payload());
  });
  expect(await screen.findByText("允许向 Acme 发送数据？")).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => {
    expect(host.answer).toHaveBeenCalledWith({
      requestId: "req-1",
      granted: null,
    });
  });
  expect(screen.queryByText("允许向 Acme 发送数据？")).toBeNull();
  expect(screen.getByText("撤回对 Acme 的同意？")).toBeTruthy();
});

it("ignores Escape while busy and does not leak the error to the next request", async () => {
  let finish:
    | ((value: { ok: false; error: { code: string } }) => void)
    | undefined;
  const host = installOi({
    answer: () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  });
  render(createElement(EgressConsentHost));
  act(() => {
    host.emit(payload());
    host.emit(
      payload({ requestId: "req-2", vendorId: "beta", providerName: "Beta" }),
    );
  });
  await screen.findByRole("dialog");
  fireEvent.click(screen.getByRole("button", { name: "允许" }));
  await waitFor(() => {
    expect(host.answer).toHaveBeenCalledTimes(1);
  });
  fireEvent.keyDown(window, { key: "Escape" });
  fireEvent.keyDown(window, { key: "Escape" });
  expect(host.answer).toHaveBeenCalledTimes(1);
  expect(screen.getByText("允许向 Acme 发送数据？")).toBeTruthy();
  finish?.({ ok: false, error: { code: "handler_threw" } });
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "没有记下这次选择。",
  );
  host.answer.mockResolvedValue({
    ok: true as const,
    value: { vendorId: "acme" },
  });
  fireEvent.click(screen.getByRole("button", { name: "允许" }));
  expect(await screen.findByText("允许向 Beta 发送数据？")).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByText("没有记下这次选择。")).toBeNull();
});

function payload(
  over: Partial<EgressConsentRequired> = {},
): EgressConsentRequired {
  return {
    requestId: "req-1",
    vendorId: "acme",
    providerName: "Acme",
    capabilities: [
      {
        id: "multimodal",
        name: "页面识别",
        sends: ["rendered_page_image"],
      },
    ],
    isAddition: false,
    ...over,
  };
}

function privacyClient(): EgressSettingsClient {
  return {
    readPromptEnabled: () =>
      Promise.resolve({ ok: true, value: { enabled: true } }),
    setPromptEnabled: (enabled) =>
      Promise.resolve({ ok: true, value: { enabled } }),
    listDestinations: () =>
      Promise.resolve({
        ok: true,
        value: [
          {
            vendorId: "acme",
            providerName: "Acme",
            capabilities: [
              {
                id: "multimodal",
                name: "页面识别",
                sends: ["rendered_page_image"],
                status: "granted",
              },
            ],
          },
        ],
      }),
    withdraw: (vendorId) => Promise.resolve({ ok: true, value: { vendorId } }),
  };
}

function installOi(over: { readonly answer?: () => Promise<unknown> } = {}): {
  readonly emit: (next: EgressConsentRequired) => void;
  readonly answer: ReturnType<typeof vi.fn>;
} {
  let listener: ((payload: EgressConsentRequired) => void) | undefined;
  const answer = vi.fn(
    over.answer ??
      (() =>
        Promise.resolve({ ok: true as const, value: { vendorId: "acme" } })),
  );
  const host = window as unknown as {
    oi?: {
      settings: {
        onEgressConsentRequired: (
          next: (payload: EgressConsentRequired) => void,
        ) => () => void;
        answerEgressConsent: typeof answer;
      };
    };
  };
  host.oi = {
    settings: {
      onEgressConsentRequired: (next) => {
        listener = next;
        return () => {
          listener = undefined;
        };
      },
      answerEgressConsent: answer,
    },
  };
  return {
    emit(next) {
      listener?.(next);
    },
    answer,
  };
}
