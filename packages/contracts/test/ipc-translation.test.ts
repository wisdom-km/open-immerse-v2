import { Value } from "@sinclair/typebox/value";
import { expect, expectTypeOf, it } from "vitest";

import type { IpcCommandDescriptor } from "../src/ipc/descriptor.js";
import {
  cancelDocument,
  getBlocks,
  onBlockChanged,
  onProgress,
  retranslateBlock,
  startDocument,
  translationIpc,
  type TranslationChannel,
  type TranslationGetBlocksRequest,
  type TranslationRetranslateBlockRequest,
} from "../src/ipc/translation.js";
import { translationIpc as exportedTranslationIpc } from "../src/index.js";

const documentId = "ab".repeat(32);

it("exposes every translation descriptor", () => {
  for (const descriptor of translationIpc) {
    expect(descriptor.expose).toBe(true);
  }
  expect(exportedTranslationIpc).toBe(translationIpc);
});

it("lists the M4 translation channels", () => {
  expectTypeOf<TranslationChannel>().toEqualTypeOf<
    | "translation.startDocument"
    | "translation.cancelDocument"
    | "translation.getBlocks"
    | "translation.retranslateBlock"
    | "translation.onBlockChanged"
    | "translation.onProgress"
  >();
  expect(translationIpc.map((descriptor) => descriptor.channel)).toEqual([
    "translation.startDocument",
    "translation.cancelDocument",
    "translation.getBlocks",
    "translation.retranslateBlock",
    "translation.onBlockChanged",
    "translation.onProgress",
  ]);
});

it("matches command descriptor shapes", () => {
  for (const descriptor of [
    startDocument,
    cancelDocument,
    getBlocks,
    retranslateBlock,
  ]) {
    expectTypeOf(descriptor).toExtend<IpcCommandDescriptor>();
  }
});

it("lists budget_cap_unset and egress_refused on paid translation commands", () => {
  expect(startDocument.errors.map((error) => error.code)).toEqual([
    "not_found",
    "provider_not_configured",
    "budget_exhausted",
    "budget_cap_unset",
    "consent_required",
    "egress_refused",
    "revision_stale",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ]);
  expect(retranslateBlock.errors.map((error) => error.code)).toEqual([
    "not_found",
    "provider_not_configured",
    "budget_exhausted",
    "budget_cap_unset",
    "consent_required",
    "egress_refused",
    "revision_stale",
    "block_not_translatable",
    "already_retranslating",
    "cancelled",
    "rejected",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ]);
  expect(cancelDocument.errors.map((error) => error.code)).not.toContain(
    "budget_cap_unset",
  );
  expect(getBlocks.errors.map((error) => error.code)).toEqual([
    "not_found",
    "revision_stale",
    "rejected",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ]);
  expect(getBlocks.errors.map((error) => error.code)).not.toContain(
    "egress_refused",
  );
});

it("accepts a start request with a document id and rejects a path", () => {
  expect(Value.Check(startDocument.request, { documentId })).toBe(true);
  expect(
    Value.Check(startDocument.request, {
      documentId,
      path: "/tmp/paper.pdf",
    }),
  ).toBe(false);
});

it("accepts getBlocks and retranslateBlock with or without revisionId", () => {
  expect(Value.Check(getBlocks.request, { documentId })).toBe(true);
  expect(
    Value.Check(getBlocks.request, { documentId, revisionId: "rev-1" }),
  ).toBe(true);
  expect(
    Value.Check(getBlocks.request, {
      documentId,
      sourceBlockIds: ["b1"],
    }),
  ).toBe(true);
  expect(Value.Check(getBlocks.request, { documentId, revisionId: "" })).toBe(
    false,
  );
  expect(
    Value.Check(retranslateBlock.request, {
      documentId,
      sourceBlockId: "b1",
    }),
  ).toBe(true);
  expect(
    Value.Check(retranslateBlock.request, {
      documentId,
      revisionId: "rev-1",
      sourceBlockId: "b1",
    }),
  ).toBe(true);
  expect(
    Value.Check(retranslateBlock.request, {
      documentId,
      revisionId: "",
      sourceBlockId: "b1",
    }),
  ).toBe(false);
  expectTypeOf<TranslationGetBlocksRequest["revisionId"]>().toEqualTypeOf<
    string | undefined
  >();
  expectTypeOf<
    TranslationRetranslateBlockRequest["revisionId"]
  >().toEqualTypeOf<string | undefined>();
});

it("keeps revision_stale on getBlocks and retranslateBlock", () => {
  expect(getBlocks.errors.map((error) => error.code)).toContain(
    "revision_stale",
  );
  expect(retranslateBlock.errors.map((error) => error.code)).toContain(
    "revision_stale",
  );
});

it("keeps budget_exhausted off the block failureKind field", () => {
  expect(
    Value.Check(onBlockChanged.payload, {
      documentId,
      revisionId: "rev-1",
      sourceBlockId: "b1",
      status: "failed",
      version: 1,
      failureKind: "network",
    }),
  ).toBe(true);
  expect(
    Value.Check(onBlockChanged.payload, {
      documentId,
      revisionId: "rev-1",
      sourceBlockId: "b1",
      status: "failed",
      version: 1,
      failureKind: "budget_exhausted",
    }),
  ).toBe(false);
});

it("reports progress in pages or blocks", () => {
  expect(
    Value.Check(onProgress.payload, {
      jobId: "job-1",
      documentId,
      step: "recognize",
      done: 1,
      total: 4,
      unit: "pages",
    }),
  ).toBe(true);
  expect(
    Value.Check(onProgress.payload, {
      jobId: "job-1",
      documentId,
      step: "translate",
      done: 2,
      total: 8,
      unit: "blocks",
    }),
  ).toBe(true);
});
