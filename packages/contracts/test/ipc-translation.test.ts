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
} from "../src/ipc/translation.js";
import { translationIpc as exportedTranslationIpc } from "../src/index.js";

const documentId = "ab".repeat(32);

it("keeps every translation descriptor unexposed", () => {
  for (const descriptor of translationIpc) {
    expect(descriptor.expose).toBe(false);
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

it("accepts a start request with a document id and rejects a path", () => {
  expect(Value.Check(startDocument.request, { documentId })).toBe(true);
  expect(
    Value.Check(startDocument.request, {
      documentId,
      path: "/tmp/paper.pdf",
    }),
  ).toBe(false);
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
