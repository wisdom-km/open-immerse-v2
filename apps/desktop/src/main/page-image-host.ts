import { MessageChannelMain } from "electron";

import {
  createPageImageVault,
  type PageImageVault,
} from "./page-image-vault.js";
import {
  pageImagePortChannel,
  readPageImageRequest,
  type PageImageChannel,
  type PageImagePort,
} from "./page-image-protocol.js";

export type PageImageTarget = {
  isDestroyed(): boolean;
  readonly webContents?: {
    isDestroyed?(): boolean;
    isLoading?(): boolean;
    isLoadingMainFrame?(): boolean;
    postMessage?(
      channel: string,
      message: unknown,
      transfer?: readonly unknown[],
    ): void;
    on?(event: string, listener: () => void): void;
  };
};

export type PageImageHost = {
  readonly take: (assetId: string) => Uint8Array | undefined;
  readonly attach: (target: PageImageTarget) => void;
  readonly offer: (target: PageImageTarget) => void;
  readonly close: () => void;
};

export type PageImageHostOptions = {
  readonly createChannel?: () => PageImageChannel;
  readonly vault?: PageImageVault;
};

type BoundPort = {
  readonly port: PageImagePort;
};

export function createPageImageHost(
  options: PageImageHostOptions = {},
): PageImageHost {
  const vault = options.vault ?? createPageImageVault();
  const createChannel = options.createChannel ?? electronChannel;
  const attached = new WeakSet<PageImageTarget>();
  const ports = new Map<PageImageTarget, BoundPort>();
  const closed = { value: false };

  return {
    take(assetId) {
      const bytes = vault.read(assetId);
      vault.drop(assetId);
      return bytes;
    },
    attach(target) {
      if (closed.value || attached.has(target)) {
        return;
      }
      attached.add(target);
      listen(target, "did-finish-load", () => {
        offerPort(target, true);
      });
      listen(target, "destroyed", () => {
        dropTarget(target);
      });
      if (ready(target)) {
        offerPort(target, false);
      }
    },
    offer(target) {
      if (!closed.value && !ports.has(target)) {
        offerPort(target, false);
      }
    },
    close() {
      closed.value = true;
      for (const target of [...ports.keys()]) {
        dropTarget(target);
      }
      vault.clear();
    },
  };

  function offerPort(target: PageImageTarget, reset: boolean): void {
    if (closed.value || !ready(target)) {
      return;
    }
    const contents = target.webContents;
    const post = contents?.postMessage;
    if (contents === undefined || typeof post !== "function") {
      return;
    }
    dropPort(target);
    if (reset) {
      vault.clear();
    }
    let channel: PageImageChannel;
    try {
      channel = createChannel();
    } catch {
      return;
    }
    channel.main.onMessage((data) => {
      handle(channel.main, data);
    });
    channel.main.start();
    ports.set(target, { port: channel.main });
    try {
      post.call(contents, pageImagePortChannel, { kind: "open" }, [
        channel.renderer,
      ]);
    } catch {
      dropPort(target);
    }
  }

  function handle(port: PageImagePort, data: unknown): void {
    const request = readPageImageRequest(data);
    if (request === null) {
      return;
    }
    if (request.op === "clear") {
      vault.clear();
      return;
    }
    if (request.op === "drop") {
      vault.drop(request.assetId);
      return;
    }
    register(port, request.id, request.bytes);
  }

  function register(port: PageImagePort, id: string, bytes: Uint8Array): void {
    try {
      const assetId = vault.register(bytes);
      port.postMessage({ op: "registered", id, assetId });
    } catch {
      port.postMessage({ op: "registerFailed", id });
    }
  }

  function dropTarget(target: PageImageTarget): void {
    dropPort(target);
    vault.clear();
  }

  function dropPort(target: PageImageTarget): void {
    const held = ports.get(target);
    if (held === undefined) {
      return;
    }
    ports.delete(target);
    try {
      held.port.close();
    } catch {
      return;
    }
  }
}

function listen(
  target: PageImageTarget,
  event: string,
  listener: () => void,
): void {
  const on = target.webContents?.on;
  if (typeof on !== "function") {
    return;
  }
  try {
    on.call(target.webContents, event, listener);
  } catch {
    return;
  }
}

function ready(target: PageImageTarget): boolean {
  if (flag(() => target.isDestroyed())) {
    return false;
  }
  const contents = target.webContents;
  if (contents === undefined) {
    return false;
  }
  return (
    !flag(() => contents.isDestroyed?.() === true) &&
    !flag(() => contents.isLoading?.() === true) &&
    !flag(() => contents.isLoadingMainFrame?.() === true)
  );
}

function flag(check: () => boolean): boolean {
  try {
    return check();
  } catch {
    return true;
  }
}

function electronChannel(): PageImageChannel {
  const channel = new MessageChannelMain();
  return {
    main: wrapMainPort(channel.port1),
    renderer: channel.port2,
  };
}

function wrapMainPort(port: {
  postMessage(message: unknown): void;
  on(event: "message", listener: (event: { data: unknown }) => void): void;
  start(): void;
  close(): void;
}): PageImagePort {
  return {
    postMessage(message) {
      port.postMessage(message);
    },
    onMessage(listener) {
      port.on("message", (event) => {
        listener(event.data);
      });
    },
    start() {
      port.start();
    },
    close() {
      port.close();
    },
  };
}
