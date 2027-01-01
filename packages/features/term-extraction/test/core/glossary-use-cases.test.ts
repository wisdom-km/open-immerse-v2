import { glossaryAddResultSchema, glossaryEntrySchema } from "@oi/contracts";
import { Value } from "@sinclair/typebox/value";
import { expect, it } from "vitest";

import { DOCUMENT_ID, setup } from "../../src/testing/index.js";

it("adds a library glossary entry by default", async () => {
  const env = setup();
  const first = await env.addGlossary({
    source: "Attention",
    target: "注意力",
  });
  expect(first.ok && Value.Check(glossaryAddResultSchema, first.value)).toBe(
    true,
  );
  expect(first.ok && first.value.kind).toBe("added");
  if (first.ok && first.value.kind === "added") {
    expect(Value.Check(glossaryEntrySchema, first.value.entry)).toBe(true);
  }
  const listed = await env.listGlossary(DOCUMENT_ID);
  expect(listed.ok && listed.value).toHaveLength(1);
});

it("returns conflict and keeps the existing target when source_key already exists", async () => {
  const env = setup();
  await env.addGlossary({
    source: "Attention",
    target: "注意力",
  });
  const second = await env.addGlossary({
    source: "attention",
    target: "注意力机制",
  });
  expect(second).toEqual({
    ok: true,
    value: { kind: "conflict", existingTarget: "注意力" },
  });
  const listed = await env.listGlossary(DOCUMENT_ID);
  expect(listed.ok && listed.value).toEqual([
    { source: "Attention", target: "注意力" },
  ]);
});

it("lets a library entry override a document entry when listing", async () => {
  const env = setup();
  await env.addGlossary(
    { source: "attention", target: "注意" },
    { kind: "document", documentId: DOCUMENT_ID },
  );
  await env.addGlossary({ source: "attention", target: "注意力" });
  const listed = await env.listGlossary(DOCUMENT_ID);
  expect(listed.ok && listed.value).toEqual([
    { source: "attention", target: "注意力" },
  ]);
});

it("updates and deletes a library glossary entry keyed by source", async () => {
  const env = setup();
  await env.addGlossary({ source: "attention", target: "注意" });
  const updated = await env.updateGlossary({
    source: "attention",
    target: "注意力",
    note: "user",
  });
  expect(updated.ok && updated.value.note).toBe("user");
  const listedAfterUpdate = await env.listGlossary(DOCUMENT_ID);
  expect(listedAfterUpdate.ok && listedAfterUpdate.value).toEqual([
    { source: "attention", target: "注意力", note: "user" },
  ]);
  const deleted = await env.deleteGlossary("Attention");
  expect(deleted.ok).toBe(true);
  const listed = await env.listGlossary(DOCUMENT_ID);
  expect(listed.ok && listed.value).toEqual([]);
});

it("rejects an empty glossary entry", async () => {
  const env = setup();
  const added = await env.addGlossary({ source: "  ", target: "注意力" });
  expect(added).toEqual({ ok: false, error: { code: "invalid_entry" } });
});
