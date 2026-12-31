import { MessageChannel } from "node:worker_threads";

import { expect, it, vi } from "vitest";

vi.mock("electron", () => {
  return {
    app: {
      on() {
        return undefined;
      },
    },
    BrowserWindow: {
      getAllWindows: () => [],
    },
    MessageChannelMain: function MessageChannelMain() {
      throw new Error("inject createChannel in extract-events tests");
    },
  };
});

import { createExtractEvents } from "../../src/main/extract-events.js";
import { createExtractHost } from "../../src/main/extract-host.js";
import type { PageImageChannel } from "../../src/main/page-image-protocol.js";
import { createFakeExtractWindow } from "./fake-extract-window.js";

const DOC = "a".repeat(64);

it("pulls registered page image bytes once over MessagePort", async () => {
  const window = createFakeExtractWindow({});
  const events = createExtractEvents({
    listWindows: () => [window],
    createChannel: nodeChannel,
  });
  const assetId = await window.registerPageImage();
  const first = await events.pullPageImage(assetId);
  const second = await events.pullPageImage(assetId);
  expect(first).toEqual(Uint8Array.from([137, 80, 78, 71, 13, 10]));
  expect(second).toBeUndefined();
  events.close?.();
});

it("returns undefined when the asset id is unknown or illegal", async () => {
  const window = createFakeExtractWindow({});
  const events = createExtractEvents({
    listWindows: () => [window],
    createChannel: nodeChannel,
  });
  await window.registerPageImage();
  expect(await events.pullPageImage("missing")).toBeUndefined();
  expect(await events.pullPageImage("a/b")).toBeUndefined();
  events.close?.();
});

it("rejects extract when the page image cannot be pulled", async () => {
  const events = createExtractEvents({
    listWindows: () => [],
    createChannel: nodeChannel,
  });
  const host = createExtractHost({
    timeoutMs: 1000,
    events,
    nextRequestId: () => "req-missing",
  });
  const pending = host.extractor.extract({ documentId: DOC, page: 1 });
  expect(
    await host.submit({
      requestId: "req-missing",
      documentId: DOC,
      page: 1,
      pageCount: 1,
      ok: true,
      assetId: "pageimg-1",
      mimeType: "image/png",
      textLayer: "trusted",
      glyphs: [],
      spans: [],
    }),
  ).toEqual({ ok: true, value: { requestId: "req-missing" } });
  expect(await pending).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  host.close();
  events.close?.();
});

it("rejects submit payloads that carry page image bytes or paths", async () => {
  const events = createExtractEvents({
    listWindows: () => [],
    createChannel: nodeChannel,
  });
  const host = createExtractHost({
    timeoutMs: 1000,
    events,
    nextRequestId: () => "req-bytes",
  });
  const pending = host.extractor.extract({ documentId: DOC, page: 1 });
  const success = {
    requestId: "req-bytes",
    documentId: DOC,
    page: 1,
    pageCount: 1,
    ok: true as const,
    assetId: "pageimg-1",
    mimeType: "image/png" as const,
    textLayer: "trusted" as const,
    glyphs: [],
    spans: [],
  };
  expect(await host.submit({ ...success, bytes: [1, 2, 3] })).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  expect(
    await host.submit({
      ...success,
      dataUrl: "data:image/png;base64,AAAA",
    }),
  ).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  expect(await host.submit({ ...success, path: "/tmp/page.png" })).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  expect(await host.submit({ ...success, filePath: "/tmp/page.png" })).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  host.close();
  expect(await pending).toEqual({
    ok: false,
    error: { code: "cancelled", retryable: false },
  });
  events.close?.();
});

it("clears held page images when the host closes", async () => {
  const window = createFakeExtractWindow({});
  const events = createExtractEvents({
    listWindows: () => [window],
    createChannel: nodeChannel,
  });
  const assetId = await window.registerPageImage();
  events.close?.();
  expect(await events.pullPageImage(assetId)).toBeUndefined();
});

function nodeChannel(): PageImageChannel {
  const channel = new MessageChannel();
  return {
    main: {
      postMessage(message) {
        channel.port1.postMessage(message);
      },
      onMessage(listener) {
        channel.port1.on("message", (data: unknown) => {
          listener(data);
        });
      },
      start() {
        channel.port1.start();
      },
      close() {
        channel.port1.close();
      },
    },
    renderer: channel.port2,
  };
}
