import type { ContentAnchor, MdDocument, Note } from "@oi/contracts";

import type { ReanchorBlock } from "../../src/index.js";

export const DOCUMENT_ID = "ab".repeat(32);

export function sampleAnchor(
  overrides: Partial<ContentAnchor> = {},
): ContentAnchor {
  return {
    documentId: DOCUMENT_ID as ContentAnchor["documentId"],
    revisionId: "rev-1" as ContentAnchor["revisionId"],
    page: 1,
    blockId: "b1" as NonNullable<ContentAnchor["blockId"]>,
    quote: { exact: "attention is all", prefix: "the ", suffix: " you need" },
    bbox: null,
    sourceTextHash: null,
    ...overrides,
  };
}

export function sampleNote(overrides: Partial<Note> = {}): Note {
  const anchor = overrides.anchor ?? sampleAnchor();
  return {
    id: "n1" as Note["id"],
    documentId: DOCUMENT_ID as Note["documentId"],
    anchor,
    quote: "attention is all",
    body: "对照笔记 $x$",
    tags: ["method"],
    anchorStatus: "anchored",
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
    ...overrides,
  };
}

export function sampleBlock(
  overrides: Partial<ReanchorBlock> = {},
): ReanchorBlock {
  return {
    page: 1,
    revisionId: "rev-2",
    blockId: "b1",
    text: "the attention is all you need",
    bbox: null,
    ...overrides,
  };
}

export function sampleDoc(text: string): MdDocument {
  return {
    fileId: null,
    title: "",
    revision: "r1",
    blocks: [
      {
        t: "paragraph",
        inline: [{ t: "text", v: text, src: { start: 0, end: text.length } }],
        src: { start: 0, end: text.length },
      },
    ],
    headings: [],
    links: [],
    truncated: false,
  };
}

export const fakeMarkdown = {
  render(text: string): MdDocument {
    return sampleDoc(text);
  },
};
