import type { GetBlocks } from "@oi/feature-translation";

import type { PageAdopter } from "./ingest-local-types.js";
import { readCurrentBlocks } from "./translation-current-blocks.js";

export function readAdoptedDocumentBlocks(input: {
  readonly adopter: PageAdopter;
  readonly getBlocks: GetBlocks;
  readonly documentId: string;
  readonly sourceBlockIds?: readonly string[];
}): unknown {
  const listed = input.adopter.listAdopted(input.documentId);
  if (!listed.ok || listed.value.length === 0) {
    return fail("not_found");
  }
  const pages = [...listed.value].sort((left, right) => left.page - right.page);
  const blocks: unknown[] = [];
  for (const page of pages) {
    const view = readCurrentBlocks(
      input.adopter,
      input.documentId,
      page.revisionId,
    );
    const result = input.getBlocks({
      documentId: input.documentId,
      revisionId: page.revisionId,
      currentRevisionId: view.currentRevisionId,
      currentBlocks: view.currentBlocks,
      ...(input.sourceBlockIds === undefined
        ? {}
        : { sourceBlockIds: input.sourceBlockIds }),
    });
    if (!result.ok) {
      return {
        ok: false,
        error: {
          code: result.error.code,
          retryable: false,
          ...(result.error.code === "revision_stale"
            ? { detail: { currentRevisionId: result.error.currentRevisionId } }
            : {}),
        },
      };
    }
    blocks.push(...result.value);
  }
  return { ok: true, value: blocks };
}

function fail(code: string): unknown {
  return { ok: false, error: { code, retryable: false } };
}
