import { describe, expect, it } from "vitest";

import type { PageTextLayerExtract, WholePageRecognition } from "@oi/contracts";

import {
  createAdoptPage,
  createGetAdoptedPage,
  createListAdoptedPages,
} from "../../src/index.js";
import { createFakeDocumentRepository } from "../../src/testing/fake-document-repository.js";

const DOCUMENT_ID = "doc-1";

describe("adopt page", () => {
  it("writes adopted blocks with stable ids and reads them by documentId", () => {
    const repository = createFakeDocumentRepository();
    const adopted = createAdoptPage(repository)({
      documentId: DOCUMENT_ID,
      recognition: page(),
      textLayer: layer(),
    });
    expect(adopted.ok).toBe(true);
    if (!adopted.ok) {
      return;
    }
    expect(adopted.value.blocks[0]?.blockId.startsWith("b1-p1-t")).toBe(true);
    const loaded = createGetAdoptedPage(repository)({
      documentId: DOCUMENT_ID,
      page: 1,
    });
    expect(loaded.ok && loaded.value.revisionId).toBe(adopted.value.revisionId);
    const listed = createListAdoptedPages(repository)({
      documentId: DOCUMENT_ID,
    });
    expect(listed.ok && listed.value).toHaveLength(1);
  });

  it("keeps the same revision when adopt is repeated with the same content", () => {
    const repository = createFakeDocumentRepository();
    const adopt = createAdoptPage(repository);
    const first = adopt({
      documentId: DOCUMENT_ID,
      recognition: page(),
      textLayer: layer(),
    });
    const second = adopt({
      documentId: DOCUMENT_ID,
      recognition: page(),
      textLayer: layer(),
    });
    expect(first.ok && second.ok && first.value.revisionId).toBe(
      second.ok ? second.value.revisionId : "",
    );
  });

  it("rejects adopt when recognition page and text-layer page differ", () => {
    const repository = createFakeDocumentRepository();
    const result = createAdoptPage(repository)({
      documentId: DOCUMENT_ID,
      recognition: page(),
      textLayer: { ...layer(), page: 2 },
    });
    expect(result).toEqual({
      ok: false,
      error: { code: "page_mismatch", message: "识别页与文字层页不一致" },
    });
  });
});

function page(): WholePageRecognition {
  return {
    page: 1,
    blocks: [
      {
        blockId: "provider",
        kind: "paragraph",
        text: "Hello world",
        latex: null,
        bbox: { x: 0.1, y: 0.2, width: 0.3, height: 0.06 },
      },
    ],
  };
}

function layer(): PageTextLayerExtract {
  return {
    page: 1,
    textLayer: "trusted",
    glyphs: [
      {
        text: "Hello world",
        bbox: { x: 0.12, y: 0.21, width: 0.2, height: 0.03 },
      },
    ],
  };
}
