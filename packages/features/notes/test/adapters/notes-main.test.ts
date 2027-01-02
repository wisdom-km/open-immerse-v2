import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it } from "vitest";

import { createNotesMain } from "../../src/adapters/notes-main.js";
import {
  DOCUMENT_ID,
  fakeMarkdown,
  sampleAnchor,
  sampleBlock,
} from "../support/note-fixture.js";

const BBOX = { x: 0.1, y: 0.2, width: 0.3, height: 0.4 };

it("createNotesMain wires handlers that persist and reanchor notes", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-notes-main-"));
  const main = createNotesMain({
    dataRoot: root,
    clock: { nowMs: () => Date.parse("2027-01-01T00:00:00.000Z") },
    ids: { next: () => "n1" },
    markdown: fakeMarkdown,
    pages: {
      listBlocks() {
        return { ok: true, value: [sampleBlock()] };
      },
    },
  });
  try {
    const created = await main.handlers.create({
      documentId: DOCUMENT_ID as never,
      anchor: sampleAnchor(),
      quote: "attention is all",
      body: "body",
      tags: ["t"],
    });
    expect(created.ok).toBe(true);
    const listed = await main.handlers.list({
      documentId: DOCUMENT_ID as never,
    });
    expect(listed.ok && listed.value).toHaveLength(1);
    const exported = await main.handlers.exportMarkdown({
      documentId: DOCUMENT_ID as never,
    });
    expect(exported.ok && exported.value.markdown).toContain(
      "attention is all",
    );
    const batch = await main.handlers.getNotesByIds({ ids: ["n1" as never] });
    expect(batch.ok && batch.value[0]?.anchor.blockId).toBe("b1");
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
});

it("reads, updates, reanchors and exports a note that stores a bbox", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-notes-bbox-"));
  const main = createNotesMain({
    dataRoot: root,
    clock: { nowMs: () => Date.parse("2027-01-01T00:00:00.000Z") },
    ids: { next: () => "n1" },
    markdown: fakeMarkdown,
    pages: {
      listBlocks() {
        return {
          ok: true,
          value: [sampleBlock({ revisionId: "rev-9", bbox: BBOX })],
        };
      },
    },
  });
  try {
    const created = await main.handlers.create({
      documentId: DOCUMENT_ID as never,
      anchor: sampleAnchor({ bbox: BBOX }),
      quote: "attention is all",
      body: "body",
      tags: ["t"],
    });
    expect(created.ok).toBe(true);
    const listed = await main.handlers.list({
      documentId: DOCUMENT_ID as never,
    });
    expect(listed.ok).toBe(true);
    if (!listed.ok) {
      return;
    }
    expect(listed.value[0]?.anchor.bbox).toEqual(BBOX);
    const batch = await main.handlers.getNotesByIds({ ids: ["n1" as never] });
    expect(batch.ok && batch.value[0]?.anchor.bbox).toEqual(BBOX);
    const updated = await main.handlers.update({
      id: "n1" as never,
      body: "changed",
    });
    expect(updated.ok && updated.value.anchor.bbox).toEqual(BBOX);
    const exported = await main.handlers.exportMarkdown({
      documentId: DOCUMENT_ID as never,
    });
    expect(exported.ok && exported.value.markdown).toContain(
      "attention is all",
    );
    const reanchored = await main.handlers.reanchor({
      documentId: DOCUMENT_ID as never,
    });
    expect(reanchored.ok).toBe(true);
    if (!reanchored.ok) {
      return;
    }
    expect(reanchored.value.notes[0]?.anchor.bbox).toEqual(BBOX);
    expect(reanchored.value.notes[0]?.anchor.revisionId).toBe("rev-9");
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
});
