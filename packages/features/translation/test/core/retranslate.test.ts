import { expect, it } from "vitest";

import {
  decideRetranslate,
  isTranslatableBlockKind,
  shouldReadCache,
  shouldWriteCache,
} from "../../src/index.js";

it("AC-58 rejects retranslate when the block is not translatable", () => {
  expect(isTranslatableBlockKind("paragraph")).toBe(true);
  expect(isTranslatableBlockKind("table")).toBe(false);
  expect(isTranslatableBlockKind("figure")).toBe(false);
  expect(isTranslatableBlockKind("formula_display")).toBe(false);
  expect(decideRetranslate({ blockKind: "table", latest: null })).toEqual({
    ok: false,
    code: "block_not_translatable",
  });
});

it("rejects a second retranslate when the latest version is already retranslating", () => {
  expect(
    decideRetranslate({
      blockKind: "paragraph",
      latest: { status: "retranslating", version: 2 },
    }),
  ).toEqual({
    ok: false,
    code: "already_retranslating",
    version: 2,
  });
});

it("AC-73 accepts retranslate without reading cache and bumps the version", () => {
  expect(
    decideRetranslate({
      blockKind: "caption",
      latest: { status: "success", version: 1 },
    }),
  ).toEqual({ ok: true, readCache: false, nextVersion: 2 });
  expect(shouldReadCache("retranslateBlock")).toBe(false);
  expect(shouldReadCache("translatePage")).toBe(true);
});

it("writes cache only for success", () => {
  expect(shouldWriteCache("success")).toBe(true);
  expect(shouldWriteCache("failed")).toBe(false);
  expect(shouldWriteCache("retranslating")).toBe(false);
});

it("starts at version 1 when the block has never been translated", () => {
  expect(decideRetranslate({ blockKind: "heading", latest: null })).toEqual({
    ok: true,
    readCache: false,
    nextVersion: 1,
  });
});
