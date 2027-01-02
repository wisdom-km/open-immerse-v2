import { Value } from "@sinclair/typebox/value";
import { expect, it } from "vitest";

import {
  bibliographicRecordSchema,
  citationSchema,
  contentAnchorSchema,
} from "../src/citation.js";
import { getBibliographicRecords, libraryIpc } from "../src/ipc/library.js";
import { getNotesByIds, notesIpc } from "../src/ipc/notes.js";
import { qaIpc } from "../src/ipc/qa.js";

const documentId = "ab".repeat(32);

const bibliographic = {
  title: "Attention Is All You Need",
  authors: ["Vaswani"],
  year: 2017,
  doi: "10.48550/arXiv.1706.03762",
  arxivId: "1706.03762",
  arxivVersion: "v5",
} as const;

const anchor = {
  documentId,
  revisionId: "rev-1",
  page: 2,
  blockId: "b1",
  quote: { exact: "scaled dot-product", prefix: "the ", suffix: " attention" },
  bbox: { x: 0.1, y: 0.2, width: 0.3, height: 0.05 },
  sourceTextHash: "hash-1",
} as const;

it("AC-27 accepts a ContentAnchor with document, revision, page, and block", () => {
  expect(Value.Check(contentAnchorSchema, anchor)).toBe(true);
  expect(
    Value.Check(contentAnchorSchema, { ...anchor, blockId: null, bbox: null }),
  ).toBe(true);
  expect(Value.Check(contentAnchorSchema, { ...anchor, page: 0 })).toBe(false);
  expect(
    Value.Check(contentAnchorSchema, { ...anchor, documentId: "short" }),
  ).toBe(false);
});

it("AC-27 accepts a located Citation and an unverified Citation", () => {
  expect(
    Value.Check(citationSchema, {
      id: "c1",
      status: "located",
      documentId,
      revisionId: "rev-1",
      page: 2,
      blockId: "b1",
      excerpt: "scaled dot-product",
      ...bibliographic,
    }),
  ).toBe(true);
  expect(
    Value.Check(citationSchema, {
      id: "c2",
      status: "unverified",
      excerpt: "unlocated claim",
      documentId: null,
      title: "",
      authors: [],
      year: null,
      doi: null,
      arxivId: null,
      arxivVersion: null,
    }),
  ).toBe(true);
});

it("AC-15 rejects an unverified Citation that pretends to have a page or block", () => {
  expect(
    Value.Check(citationSchema, {
      id: "c3",
      status: "unverified",
      excerpt: "claim",
      documentId,
      page: 2,
      blockId: "b1",
      ...bibliographic,
    }),
  ).toBe(false);
  expect(
    Value.Check(citationSchema, {
      id: "c4",
      status: "located",
      documentId,
      revisionId: "rev-1",
      page: 2,
      excerpt: "missing block",
      ...bibliographic,
    }),
  ).toBe(false);
});

it("AC-27 accepts a BibliographicRecord with title, authors, year, DOI, and arXiv", () => {
  expect(
    Value.Check(bibliographicRecordSchema, {
      documentId,
      ...bibliographic,
    }),
  ).toBe(true);
  expect(
    Value.Check(bibliographicRecordSchema, {
      documentId,
      title: "Unknown preprint",
      authors: [],
      year: null,
      doi: null,
      arxivId: null,
      arxivVersion: null,
    }),
  ).toBe(true);
  expect(
    Value.Check(getBibliographicRecords.request, { documentIds: [documentId] }),
  ).toBe(true);
  expect(
    Value.Check(getBibliographicRecords.response, [
      { documentId, ...bibliographic },
    ]),
  ).toBe(true);
  expect(getBibliographicRecords.expose).toBe(false);
  expect(getNotesByIds.expose).toBe(false);
});

it("AC-27 does not declare a writing IPC channel", () => {
  const channels = [
    ...libraryIpc.map((descriptor) => descriptor.channel),
    ...notesIpc.map((descriptor) => descriptor.channel),
    ...qaIpc.map((descriptor) => descriptor.channel),
  ];
  expect(channels.some((channel) => channel.startsWith("writing."))).toBe(
    false,
  );
});
