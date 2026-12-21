import type { Result } from "@oi/kernel";

import type {
  DocumentRegistry,
  RegisteredDocument,
} from "../application/ports/document-registry.js";
import {
  ingestPortFailure,
  type IngestPortFailure,
} from "../application/ports/ingest-port-failure.js";

export function createMemoryDocumentRegistry(): DocumentRegistry {
  const rows = new Map<string, RegisteredDocument>();
  return {
    read(documentId) {
      return { ok: true, value: rows.get(documentId) ?? null };
    },
    register(input) {
      if (input.documentId.length === 0 || input.pageCount < 1) {
        return fail("rejected");
      }
      const existing = rows.get(input.documentId);
      if (existing !== undefined) {
        return { ok: true, value: existing };
      }
      const created = {
        documentId: input.documentId,
        pageCount: input.pageCount,
        pipelineStarted: false,
      };
      rows.set(input.documentId, created);
      return { ok: true, value: created };
    },
    markPipelineStarted(documentId) {
      const existing = rows.get(documentId);
      if (existing === undefined) {
        return fail("not_found");
      }
      const next = { ...existing, pipelineStarted: true };
      rows.set(documentId, next);
      return { ok: true, value: next };
    },
  };
}

function fail(
  code: "rejected" | "not_found",
): Result<never, IngestPortFailure> {
  return { ok: false, error: ingestPortFailure(code) };
}
