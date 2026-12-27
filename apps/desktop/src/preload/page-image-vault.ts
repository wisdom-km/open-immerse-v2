const ASSET_ID = /^[^/\\]+$/;
const DEFAULT_MAX_ENTRIES = 8;
const DEFAULT_MAX_BYTES = 32 * 1024 * 1024;

export type PageImageVault = {
  readonly register: (bytes: Uint8Array) => string;
  readonly read: (assetId: string) => Uint8Array | undefined;
  readonly drop: (assetId: string) => void;
  readonly clear: () => void;
};

export type PageImageVaultLimits = {
  readonly maxEntries?: number;
  readonly maxBytes?: number;
};

export function createPageImageVault(
  limits: PageImageVaultLimits = {},
): PageImageVault {
  const images = new Map<string, Uint8Array>();
  const state = { n: 0, bytes: 0 };
  const maxEntries = limits.maxEntries ?? DEFAULT_MAX_ENTRIES;
  const maxBytes = limits.maxBytes ?? DEFAULT_MAX_BYTES;
  return {
    register(bytes) {
      const copy = Uint8Array.from(bytes);
      if (copy.byteLength > maxBytes) {
        throw new Error("page image exceeds vault byte limit");
      }
      evictUntilFits(images, state, copy.byteLength, maxEntries, maxBytes);
      state.n += 1;
      const assetId = `pageimg-${String(state.n)}`;
      images.set(assetId, copy);
      state.bytes += copy.byteLength;
      return assetId;
    },
    read(assetId) {
      if (!ASSET_ID.test(assetId)) {
        return undefined;
      }
      const held = images.get(assetId);
      return held === undefined ? undefined : Uint8Array.from(held);
    },
    drop(assetId) {
      forget(images, state, assetId);
    },
    clear() {
      images.clear();
      state.bytes = 0;
    },
  };
}

function evictUntilFits(
  images: Map<string, Uint8Array>,
  state: { bytes: number },
  incoming: number,
  maxEntries: number,
  maxBytes: number,
): void {
  while (images.size >= maxEntries || state.bytes + incoming > maxBytes) {
    const oldest = images.keys().next().value;
    if (oldest === undefined) {
      return;
    }
    forget(images, state, oldest);
  }
}

function forget(
  images: Map<string, Uint8Array>,
  state: { bytes: number },
  assetId: string,
): void {
  const held = images.get(assetId);
  if (held === undefined) {
    return;
  }
  images.delete(assetId);
  state.bytes -= held.byteLength;
}
