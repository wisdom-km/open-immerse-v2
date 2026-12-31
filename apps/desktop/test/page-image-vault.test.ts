import { expect, it } from "vitest";

import { createPageImageVault } from "../src/main/page-image-vault.js";

it("evicts the oldest page image when the entry limit is reached", () => {
  const vault = createPageImageVault({ maxEntries: 2, maxBytes: 1024 });
  const first = vault.register(Uint8Array.from([1]));
  const second = vault.register(Uint8Array.from([2]));
  const third = vault.register(Uint8Array.from([3]));
  expect(vault.read(first)).toBeUndefined();
  expect(vault.read(second)).toEqual(Uint8Array.from([2]));
  expect(vault.read(third)).toEqual(Uint8Array.from([3]));
});

it("evicts the oldest page image when the byte limit is reached", () => {
  const vault = createPageImageVault({ maxEntries: 8, maxBytes: 4 });
  const first = vault.register(Uint8Array.from([1, 1, 1]));
  const second = vault.register(Uint8Array.from([2, 2, 2]));
  expect(vault.read(first)).toBeUndefined();
  expect(vault.read(second)).toEqual(Uint8Array.from([2, 2, 2]));
});

it("rejects a single page image that exceeds the byte limit", () => {
  const vault = createPageImageVault({ maxEntries: 8, maxBytes: 2 });
  expect(() => vault.register(Uint8Array.from([1, 2, 3]))).toThrow();
});

it("drops and clears registered page images", () => {
  const vault = createPageImageVault({ maxEntries: 8, maxBytes: 1024 });
  const assetId = vault.register(Uint8Array.from([9]));
  vault.drop(assetId);
  expect(vault.read(assetId)).toBeUndefined();
  const kept = vault.register(Uint8Array.from([8]));
  vault.clear();
  expect(vault.read(kept)).toBeUndefined();
});

it("returns undefined when the asset id is unknown or illegal", () => {
  const vault = createPageImageVault({ maxEntries: 8, maxBytes: 1024 });
  vault.register(Uint8Array.from([1]));
  expect(vault.read("missing")).toBeUndefined();
  expect(vault.read("a/b")).toBeUndefined();
  expect(vault.read("a\\b")).toBeUndefined();
});
