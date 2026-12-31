import { MessageChannel } from "node:worker_threads";

import { expect, it } from "vitest";

import { createPageImageHost } from "../../src/main/page-image-host.js";
import type { PageImageChannel } from "../../src/main/page-image-protocol.js";
import { createPageImageVault } from "../../src/main/page-image-vault.js";

it("registers page image bytes over MessagePort and takes them once", async () => {
  const host = createPageImageHost({ createChannel: nodeChannel });
  const window = fakeTarget();
  host.attach(window.target);
  const assetId = await window.register(Uint8Array.from([137, 80, 78, 71]));
  expect(host.take(assetId)).toEqual(Uint8Array.from([137, 80, 78, 71]));
  expect(host.take(assetId)).toBeUndefined();
  host.close();
});

it("returns undefined for unknown or illegal asset ids", async () => {
  const host = createPageImageHost({ createChannel: nodeChannel });
  const window = fakeTarget();
  host.attach(window.target);
  await window.register(Uint8Array.from([1]));
  expect(host.take("missing")).toBeUndefined();
  expect(host.take("a/b")).toBeUndefined();
  host.close();
});

it("rejects a page image that exceeds the vault byte limit", async () => {
  const host = createPageImageHost({
    createChannel: nodeChannel,
    vault: createPageImageVault({ maxEntries: 8, maxBytes: 2 }),
  });
  const window = fakeTarget();
  host.attach(window.target);
  await expect(window.register(Uint8Array.from([1, 2, 3]))).rejects.toThrow(
    "page image register failed",
  );
  host.close();
});

it("clears held page images when the page reloads", async () => {
  const host = createPageImageHost({ createChannel: nodeChannel });
  const window = fakeTarget();
  host.attach(window.target);
  const assetId = await window.register(Uint8Array.from([9]));
  window.reload();
  expect(host.take(assetId)).toBeUndefined();
  host.close();
});

it("evicts the oldest page image when nine images are registered", async () => {
  const host = createPageImageHost({ createChannel: nodeChannel });
  const window = fakeTarget();
  host.attach(window.target);
  const ids: string[] = [];
  for (let index = 0; index < 9; index += 1) {
    ids.push(await window.register(Uint8Array.from([index + 1])));
  }
  const first = ids[0];
  const last = ids[8];
  expect(first).toBeDefined();
  expect(last).toBeDefined();
  if (first === undefined || last === undefined) {
    return;
  }
  expect(host.take(first)).toBeUndefined();
  expect(host.take(last)).toEqual(Uint8Array.from([9]));
  host.close();
});

it("clears held page images when the host closes", async () => {
  const host = createPageImageHost({ createChannel: nodeChannel });
  const window = fakeTarget();
  host.attach(window.target);
  const assetId = await window.register(Uint8Array.from([8]));
  host.close();
  expect(host.take(assetId)).toBeUndefined();
});

function fakeTarget(): {
  readonly target: {
    isDestroyed: () => boolean;
    webContents: {
      isDestroyed: () => boolean;
      isLoading: () => boolean;
      postMessage: (
        channel: string,
        message: unknown,
        transfer?: readonly unknown[],
      ) => void;
      on: (event: string, listener: () => void) => void;
    };
  };
  register: (bytes: Uint8Array) => Promise<string>;
  reload: () => void;
} {
  const listeners = new Map<string, Array<() => void>>();
  const state: {
    port: RendererPort | undefined;
    n: number;
    pending: Map<
      string,
      { resolve: (id: string) => void; reject: (error: Error) => void }
    >;
  } = { port: undefined, n: 0, pending: new Map() };
  return {
    target: {
      isDestroyed: () => false,
      webContents: {
        isDestroyed: () => false,
        isLoading: () => false,
        postMessage(_channel, _message, transfer) {
          const port = asRendererPort(transfer?.[0]);
          if (port === undefined) {
            return;
          }
          state.port = port;
          port.onMessage((data) => {
            settle(state.pending, data);
          });
          port.start();
        },
        on(event, listener) {
          const held = listeners.get(event) ?? [];
          held.push(listener);
          listeners.set(event, held);
        },
      },
    },
    register(bytes) {
      const port = state.port;
      if (port === undefined) {
        return Promise.reject(new Error("page image port missing"));
      }
      state.n += 1;
      const id = `host-${String(state.n)}`;
      return new Promise((resolve, reject) => {
        state.pending.set(id, { resolve, reject });
        port.postMessage({ op: "register", id, bytes });
      });
    },
    reload() {
      for (const listener of listeners.get("did-finish-load") ?? []) {
        listener();
      }
    },
  };
}

type RendererPort = {
  postMessage(message: unknown): void;
  onMessage(listener: (data: unknown) => void): void;
  start(): void;
};

function asRendererPort(value: unknown): RendererPort | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  if (
    !("postMessage" in value) ||
    typeof value.postMessage !== "function" ||
    !("start" in value) ||
    typeof value.start !== "function"
  ) {
    return undefined;
  }
  const port = value as {
    postMessage(message: unknown): void;
    start(): void;
    addEventListener?: (
      event: "message",
      listener: (event: { data: unknown }) => void,
    ) => void;
    on?: (event: "message", listener: (data: unknown) => void) => void;
  };
  return {
    postMessage(message) {
      port.postMessage(message);
    },
    onMessage(listener) {
      if (typeof port.addEventListener === "function") {
        port.addEventListener("message", (event) => {
          listener(event.data);
        });
        return;
      }
      port.on?.("message", listener);
    },
    start() {
      port.start();
    },
  };
}

function settle(
  pending: Map<
    string,
    { resolve: (id: string) => void; reject: (error: Error) => void }
  >,
  data: unknown,
): void {
  if (typeof data !== "object" || data === null || !("id" in data)) {
    return;
  }
  if (typeof data.id !== "string") {
    return;
  }
  const waiter = pending.get(data.id);
  if (waiter === undefined) {
    return;
  }
  pending.delete(data.id);
  if (
    "op" in data &&
    data.op === "registered" &&
    "assetId" in data &&
    typeof data.assetId === "string"
  ) {
    waiter.resolve(data.assetId);
    return;
  }
  waiter.reject(new Error("page image register failed"));
}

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
