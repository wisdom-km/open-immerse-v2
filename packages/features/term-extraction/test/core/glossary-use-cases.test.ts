import { glossaryEntrySchema } from "@oi/contracts";
import { Value } from "@sinclair/typebox/value";
import { expect, it } from "vitest";

import { DOCUMENT_ID, setup } from "../../src/testing/index.js";

it("adds a library glossary entry by default and stays idempotent on the same source", async () => {
  const env = setup();
  const first = await env.addGlossary({
    source: "Attention",
    target: "注意力",
  });
  const second = await env.addGlossary({
    source: "attention",
    target: "注意力机制",
  });
  expect(first.ok && Value.Check(glossaryEntrySchema, first.value)).toBe(true);
  expect(second.ok && second.value.target).toBe("注意力机制");
  const listed = await env.listGlossary(DOCUMENT_ID);
  expect(listed.ok && listed.value).toHaveLength(1);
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
