import { expect, it } from "vitest";

import type { PdfExtractSubmitRequest } from "../../../../packages/contracts/src/ipc/pdf-extract.js";

const documentId = "ab".repeat(32);
const pngDataUrl =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

type Bridge = { dispose(): void };

type Harness = {
  readonly bridge: Bridge;
  readonly submitted: PdfExtractSubmitRequest[];
  readonly registered: Uint8Array[];
  readonly dropped: string[];
  emit(payload: unknown): void;
  unsubscribed(): boolean;
  extracts(): number;
  cleared(): boolean;
};

it("submits spans, bbox and assetId when a page extract succeeds", async () => {
  const harness = await openHarness();
  harness.emit(request("req-ok", 1));
  const payload = await waitSubmit(harness, 1);
  expect(payload.ok).toBe(true);
  if (!payload.ok) {
    return;
  }
  expect(payload.assetId).toBe("page-image-1");
  expect(payload.pageCount).toBe(2);
  expect(payload.mimeType).toBe("image/png");
  expect(payload.textLayer).toBe("trusted");
  expect(payload.spans).toHaveLength(1);
  expect(payload.spans[0]?.text).toBe("Hello");
  expect(payload.spans[0]?.bbox.x).toBeCloseTo(20 / 200);
  expect(payload.glyphs[0]?.bbox).toEqual(payload.spans[0]?.bbox);
  expect(harness.registered[0]?.byteLength).toBeGreaterThan(0);
  expect(contractShape(payload)).toBe(true);
  assertNoInlineImage(payload);
  harness.bridge.dispose();
});

it("maps structured extract failures onto contract codes", async () => {
  const cases: ReadonlyArray<{
    readonly name: string;
    readonly setup: HarnessOptions;
    readonly page: number;
    readonly code: string;
    readonly retryable: boolean;
    readonly pageCount: number | null;
  }> = [
    {
      name: "missing document",
      setup: { missing: true },
      page: 1,
      code: "not_found",
      retryable: false,
      pageCount: null,
    },
    {
      name: "page past the end",
      setup: {},
      page: 3,
      code: "invalid_page",
      retryable: false,
      pageCount: 2,
    },
    {
      name: "text layer throws",
      setup: { textError: true },
      page: 1,
      code: "text_extract_failed",
      retryable: true,
      pageCount: 2,
    },
    {
      name: "canvas context missing",
      setup: { context: null },
      page: 1,
      code: "canvas_unavailable",
      retryable: true,
      pageCount: 2,
    },
    {
      name: "render rejects",
      setup: { renderError: true },
      page: 1,
      code: "render_failed",
      retryable: true,
      pageCount: 2,
    },
    {
      name: "encode throws",
      setup: { encodeError: true },
      page: 1,
      code: "encode_failed",
      retryable: true,
      pageCount: 2,
    },
    {
      name: "dpi is not usable",
      setup: { dpi: 0 },
      page: 1,
      code: "invalid_options",
      retryable: false,
      pageCount: 2,
    },
    {
      name: "asset id looks like a path",
      setup: { assetId: "/tmp/page.png" },
      page: 1,
      code: "encode_failed",
      retryable: true,
      pageCount: 2,
    },
  ];

  for (const sample of cases) {
    const harness = await openHarness(sample.setup);
    harness.emit(request(`req-${sample.code}-${sample.name}`, sample.page));
    const payload = await waitSubmit(harness, 1);
    expect(payload.ok, sample.name).toBe(false);
    if (payload.ok) {
      return;
    }
    expect(payload.code, sample.name).toBe(sample.code);
    expect(payload.retryable, sample.name).toBe(sample.retryable);
    expect(payload.pageCount, sample.name).toBe(sample.pageCount);
    expect(contractShape(payload), sample.name).toBe(true);
    assertNoInlineImage(payload);
    harness.bridge.dispose();
  }
});

it("reports invalid_options when the request carries an extra path", async () => {
  const harness = await openHarness();
  harness.emit({ ...request("req-extra", 1), path: "/tmp/paper.pdf" });
  const payload = await waitSubmit(harness, 1);
  expect(payload.ok).toBe(false);
  if (!payload.ok) {
    expect(payload.code).toBe("invalid_options");
    expect(payload.retryable).toBe(false);
  }
  harness.bridge.dispose();
});

it("ignores a request whose document id cannot form a contract payload", async () => {
  const harness = await openHarness();
  harness.emit({
    requestId: "req-bad-id",
    documentId: "not-a-document",
    page: 1,
  });
  await Promise.resolve();
  await Promise.resolve();
  expect(harness.submitted).toHaveLength(0);
  harness.bridge.dispose();
});

it("uses textLayer none when the page has no glyphs", async () => {
  const harness = await openHarness({ items: [] });
  harness.emit(request("req-empty", 1));
  const payload = await waitSubmit(harness, 1);
  expect(payload.ok).toBe(true);
  if (payload.ok) {
    expect(payload.textLayer).toBe("none");
    expect(payload.glyphs).toEqual([]);
    expect(payload.spans).toEqual([]);
  }
  harness.bridge.dispose();
});

it("drops a duplicate in-flight request and resubmits a finished one", async () => {
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const harness = await openHarness({ textGate: gate });
  harness.emit(request("req-dup", 1));
  harness.emit(request("req-dup", 1));
  await waitExtracts(harness, 1);
  expect(harness.submitted).toHaveLength(0);
  expect(harness.extracts()).toBe(1);
  release?.();
  const first = await waitSubmit(harness, 1);
  harness.emit(request("req-dup", 1));
  const second = await waitSubmit(harness, 2);
  expect(second).toEqual(first);
  expect(harness.extracts()).toBe(1);
  harness.bridge.dispose();
});

it("drops a registered page image when dispose cancels the extract", async () => {
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const harness = await openHarness({ submitGate: gate });
  harness.emit(request("req-drop", 1));
  await waitRegistered(harness, 1);
  harness.bridge.dispose();
  expect(harness.dropped).toEqual(["page-image-1"]);
  expect(harness.cleared()).toBe(true);
  release?.();
});

it("keeps a registered page image after a successful submit", async () => {
  const harness = await openHarness();
  harness.emit(request("req-keep", 1));
  const payload = await waitSubmit(harness, 1);
  expect(payload.ok).toBe(true);
  expect(harness.dropped).toEqual([]);
  harness.bridge.dispose();
  expect(harness.cleared()).toBe(true);
});

it("submits cancelled and stops listening after dispose", async () => {
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const harness = await openHarness({ textGate: gate });
  harness.emit(request("req-cancel", 1));
  await Promise.resolve();
  harness.bridge.dispose();
  const payload = await waitSubmit(harness, 1);
  expect(payload.ok).toBe(false);
  if (!payload.ok) {
    expect(payload.code).toBe("cancelled");
    expect(payload.retryable).toBe(false);
  }
  expect(harness.unsubscribed()).toBe(true);
  release?.();
  harness.emit(request("req-after", 1));
  await Promise.resolve();
  await Promise.resolve();
  expect(harness.submitted).toHaveLength(1);
  expect(harness.submitted[0]?.ok).toBe(false);
});

type HarnessOptions = {
  readonly missing?: boolean;
  readonly textError?: boolean;
  readonly renderError?: boolean;
  readonly encodeError?: boolean;
  readonly context?: null;
  readonly dpi?: number;
  readonly assetId?: string;
  readonly items?: readonly unknown[];
  readonly textGate?: Promise<void>;
  readonly submitGate?: Promise<void>;
};

async function openHarness(options: HarnessOptions = {}): Promise<Harness> {
  // 根 tsconfig 收录本目录且 lib 不含 DOM。静态导入桥接会把 Canvas 类型拉进该程序。
  const href = new URL(
    "../../src/renderer/pdf-extract/extract-bridge.js",
    import.meta.url,
  ).href;
  const loaded = (await import(href)) as {
    createPdfExtractBridge(deps: unknown): Bridge;
  };
  const submitted: PdfExtractSubmitRequest[] = [];
  const registered: Uint8Array[] = [];
  const dropped: string[] = [];
  const state = {
    listener: undefined as ((payload: unknown) => void) | undefined,
    unsubscribed: false,
    extracts: 0,
    cleared: false,
  };
  const bridge = loaded.createPdfExtractBridge({
    subscribeExtractPage(listener: (payload: unknown) => void) {
      state.listener = listener;
      return () => {
        state.unsubscribed = true;
        state.listener = undefined;
      };
    },
    async submitPageExtract(payload: PdfExtractSubmitRequest) {
      if (options.submitGate !== undefined) {
        await options.submitGate;
      }
      submitted.push(payload);
      return { requestId: payload.requestId };
    },
    loadDocument() {
      if (options.missing === true) {
        return Promise.resolve(null);
      }
      return Promise.resolve({
        pageCount: 2,
        getPage() {
          return Promise.resolve(fakePage(options, state));
        },
      });
    },
    registerPageImage(input: { bytes: Uint8Array }) {
      registered.push(input.bytes);
      return Promise.resolve(options.assetId ?? "page-image-1");
    },
    dropPageImage(assetId: string) {
      dropped.push(assetId);
    },
    clearPageImages() {
      state.cleared = true;
    },
    render: {
      dpi: options.dpi ?? 72,
      maxEdgePx: 1000,
      format: "png",
      canvasFactory: {
        create(width: number, height: number) {
          return fakeCanvas(width, height, options);
        },
      },
    },
  });
  return {
    bridge,
    submitted,
    registered,
    dropped,
    emit(payload) {
      state.listener?.(payload);
    },
    unsubscribed() {
      return state.unsubscribed;
    },
    extracts() {
      return state.extracts;
    },
    cleared() {
      return state.cleared;
    },
  };
}

function fakePage(
  options: HarnessOptions,
  state: { extracts: number },
): Record<string, unknown> {
  return {
    rotate: 0,
    getViewport(params: { scale: number }) {
      return {
        width: 200 * params.scale,
        height: 400 * params.scale,
        rotation: 0,
        convertToViewportPoint(x: number, y: number) {
          return [x * params.scale, (400 - y) * params.scale];
        },
      };
    },
    render() {
      return {
        promise:
          options.renderError === true
            ? Promise.reject(new Error("render"))
            : Promise.resolve(),
      };
    },
    async getTextContent() {
      state.extracts += 1;
      if (options.textGate !== undefined) {
        await options.textGate;
      }
      if (options.textError === true) {
        throw new Error("text");
      }
      return {
        items: options.items ?? [
          {
            str: "Hello",
            dir: "ltr",
            transform: [10, 0, 0, 10, 20, 360],
            width: 40,
            height: 10,
            fontName: "F1",
            hasEOL: true,
          },
        ],
      };
    },
  };
}

function fakeCanvas(
  width: number,
  height: number,
  options: HarnessOptions,
): Record<string, unknown> {
  return {
    width,
    height,
    getContext() {
      if (options.context === null) {
        return null;
      }
      return {};
    },
    toDataURL() {
      if (options.encodeError === true) {
        throw new Error("encode");
      }
      return pngDataUrl;
    },
  };
}

function request(
  requestId: string,
  page: number,
): {
  requestId: string;
  documentId: string;
  page: number;
} {
  return { requestId, documentId, page };
}

async function waitExtracts(harness: Harness, count: number): Promise<void> {
  for (let step = 0; step < 40; step += 1) {
    if (harness.extracts() >= count) {
      return;
    }
    await Promise.resolve();
  }
  throw new Error("extract did not start");
}

async function waitRegistered(harness: Harness, count: number): Promise<void> {
  for (let step = 0; step < 40; step += 1) {
    if (harness.registered.length >= count) {
      return;
    }
    await Promise.resolve();
  }
  throw new Error("page image was not registered");
}

async function waitSubmit(
  harness: Harness,
  count: number,
): Promise<PdfExtractSubmitRequest> {
  for (let step = 0; step < 40; step += 1) {
    const payload = harness.submitted[count - 1];
    if (payload !== undefined) {
      return payload;
    }
    await Promise.resolve();
  }
  throw new Error("submit did not arrive");
}

function assertNoInlineImage(payload: PdfExtractSubmitRequest): void {
  const encoded = JSON.stringify(payload);
  expect(encoded.includes("data:")).toBe(false);
  expect(encoded.includes("/tmp/")).toBe(false);
  walk(payload);
}

function contractShape(payload: PdfExtractSubmitRequest): boolean {
  const keys = Object.keys(payload);
  if (payload.ok) {
    return (
      payload.assetId.length > 0 &&
      !/[\\/]/.test(payload.assetId) &&
      keys.includes("glyphs") &&
      keys.includes("spans") &&
      keys.includes("textLayer")
    );
  }
  return keys.includes("code") && keys.includes("retryable");
}

function walk(value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) {
      walk(item);
    }
    return;
  }
  if (typeof value !== "object" || value === null) {
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    expect(["bytes", "dataUrl", "dataURL", "path"]).not.toContain(key);
    walk(child);
  }
}
