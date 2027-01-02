import { Value } from "@sinclair/typebox/value";
import { expect, expectTypeOf, it } from "vitest";

import type { IpcCommandDescriptor } from "../src/ipc/descriptor.js";
import {
  askQa,
  cancelQa,
  getQaSession,
  getQaSnapshot,
  listQaSessions,
  onQaAnswerDelta,
  qaIpc,
  type QaChannel,
} from "../src/ipc/qa.js";
import { qaIpc as exportedQaIpc } from "../src/index.js";
import {
  qaContextSchema,
  qaMessageSchema,
  qaSessionSchema,
  qaStreamSnapshotSchema,
  qaTurnStatusSchema,
  type QaTurnStatus,
} from "../src/qa.js";

const documentId = "ab".repeat(32);

const located = {
  id: "c1",
  status: "located",
  documentId,
  revisionId: "rev-1",
  page: 1,
  blockId: "b1",
  excerpt: "attention",
  title: "Paper",
  authors: ["A"],
  year: 2020,
  doi: null,
  arxivId: null,
  arxivVersion: null,
} as const;

it("exposes every qa descriptor after desktop wiring", () => {
  for (const descriptor of qaIpc) {
    expect(descriptor.expose).toBe(true);
  }
  expect(exportedQaIpc).toBe(qaIpc);
});

it("lists the qa channels", () => {
  expectTypeOf<QaChannel>().toEqualTypeOf<
    | "qa.listSessions"
    | "qa.getSession"
    | "qa.ask"
    | "qa.cancel"
    | "qa.getSnapshot"
    | "qa.onAnswerDelta"
  >();
  expect(qaIpc.map((descriptor) => descriptor.channel)).toEqual([
    "qa.listSessions",
    "qa.getSession",
    "qa.ask",
    "qa.cancel",
    "qa.getSnapshot",
    "qa.onAnswerDelta",
  ]);
});

it("persists a QaSession and a QaMessage with citations", () => {
  expect(
    Value.Check(qaSessionSchema, {
      id: "s1",
      documentId,
      createdAt: "2027-01-01T00:00:00Z",
      updatedAt: "2027-01-01T00:00:00Z",
    }),
  ).toBe(true);
  expect(
    Value.Check(qaMessageSchema, {
      id: "m1",
      sessionId: "s1",
      role: "assistant",
      markdown: "Answer with $x$.",
      citations: [located],
      status: "completed",
      createdAt: "2027-01-01T00:00:00Z",
    }),
  ).toBe(true);
});

it("AC-62 accepts text-only and text-and-crops context", () => {
  expect(
    Value.Check(qaContextSchema, {
      kind: "text",
      text: "page text",
      captions: ["Figure 1"],
    }),
  ).toBe(true);
  expect(
    Value.Check(qaContextSchema, {
      kind: "text_and_crops",
      text: "page text",
      captions: ["Figure 1"],
      crops: [{ assetId: "a1", page: 1, blockId: "b1" }],
    }),
  ).toBe(true);
  expect(
    Value.Check(qaContextSchema, {
      kind: "text",
      text: "page text",
      captions: [],
      crops: [{ assetId: "a1", page: 1, blockId: null }],
    }),
  ).toBe(false);
});

it("AC-47 keeps closed blocks and the unclosed tail on the stream snapshot", () => {
  expect(
    Value.Check(qaStreamSnapshotSchema, {
      sessionId: "s1",
      messageId: "m1",
      closedBlocks: ["Closed paragraph."],
      unclosedTail: "inline $x",
      citations: [located],
      status: "streaming",
      done: false,
    }),
  ).toBe(true);
  expect(
    Value.Check(onQaAnswerDelta.payload, {
      sessionId: "s1",
      messageId: "m1",
      closedBlocks: [],
      unclosedTail: "",
      citations: [],
      status: "completed",
      done: true,
    }),
  ).toBe(true);
});

it("records streaming, completed, cancelled, and failed turn states", () => {
  expectTypeOf<
    Exclude<QaTurnStatus, "streaming" | "completed" | "cancelled" | "failed">
  >().toBeNever();
  for (const status of [
    "streaming",
    "completed",
    "cancelled",
    "failed",
  ] as const) {
    expect(Value.Check(qaTurnStatusSchema, status)).toBe(true);
    expect(
      Value.Check(qaMessageSchema, {
        id: "m1",
        sessionId: "s1",
        role: "assistant",
        markdown: "partial",
        citations: [],
        status,
        createdAt: "2027-01-01T00:00:00Z",
      }),
    ).toBe(true);
  }
  expect(Value.Check(qaTurnStatusSchema, "done")).toBe(false);
  expect(
    Value.Check(qaStreamSnapshotSchema, {
      sessionId: "s1",
      messageId: "m1",
      closedBlocks: ["Partial."],
      unclosedTail: "",
      citations: [],
      status: "cancelled",
      done: true,
    }),
  ).toBe(true);
  expect(
    Value.Check(qaStreamSnapshotSchema, {
      sessionId: "s1",
      messageId: "m1",
      closedBlocks: [],
      unclosedTail: "partial",
      citations: [],
      status: "failed",
      error: { code: "handler_threw" },
      done: true,
    }),
  ).toBe(true);
  expect(
    Value.Check(qaMessageSchema, {
      id: "m1",
      sessionId: "s1",
      role: "assistant",
      markdown: "partial",
      citations: [],
      status: "failed",
      error: { code: "budget_exhausted" },
      createdAt: "2027-01-01T00:00:00Z",
    }),
  ).toBe(true);
  expect(
    Value.Check(qaMessageSchema, {
      id: "m1",
      sessionId: "s1",
      role: "assistant",
      markdown: "Answer with $x$.",
      citations: [located],
      createdAt: "2027-01-01T00:00:00Z",
    }),
  ).toBe(false);
});

it("declares qa.ask paid-call errors and cancel", () => {
  expectTypeOf(askQa).toExtend<IpcCommandDescriptor>();
  expect(askQa.errors.map((error) => error.code)).toEqual([
    "not_found",
    "provider_not_configured",
    "budget_exhausted",
    "budget_cap_unset",
    "consent_required",
    "egress_refused",
    "cancelled",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ]);
  expect(cancelQa.idempotent).toBe(true);
  expect(listQaSessions.idempotent).toBe(true);
  expect(getQaSession.idempotent).toBe(true);
  expect(getQaSnapshot.idempotent).toBe(true);
  expect(
    Value.Check(askQa.request, {
      documentId,
      question: "What is attention?",
      context: { kind: "text", text: "page", captions: [] },
    }),
  ).toBe(true);
  expect(
    Value.Check(askQa.response, {
      jobId: "j1",
      sessionId: "s1",
      messageId: "m1",
    }),
  ).toBe(true);
});
