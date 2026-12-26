const ASSET_ID = /^[^/\\]+$/;

export type PageImageVault = {
  readonly register: (bytes: Uint8Array) => string;
  readonly read: (assetId: string) => Uint8Array | undefined;
  readonly drop: (assetId: string) => void;
  readonly clear: () => void;
};

export function createPageImageVault(): PageImageVault {
  const images = new Map<string, Uint8Array>();
  const state = { n: 0 };
  return {
    register(bytes) {
      state.n += 1;
      const assetId = `pageimg-${String(state.n)}`;
      images.set(assetId, Uint8Array.from(bytes));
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
      images.delete(assetId);
    },
    clear() {
      images.clear();
    },
  };
}
