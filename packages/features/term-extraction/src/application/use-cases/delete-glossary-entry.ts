import type { Result } from "@oi/kernel";

import { normalizeSurface } from "../../domain/term-normalize.js";
import type { TermUseCaseError } from "../errors.js";
import type { GlossaryScope } from "./add-glossary-entry.js";
import type { TermUseCaseDeps } from "../use-case-deps.js";

export type DeleteGlossaryEntry = (
  source: string,
  scope?: GlossaryScope,
) => Promise<Result<{ source: string }, TermUseCaseError>>;

export function createDeleteGlossaryEntry(
  deps: TermUseCaseDeps,
): DeleteGlossaryEntry {
  return (source, scope = { kind: "library" }) => {
    const cleaned = normalizeSurface(source);
    if (cleaned.length === 0) {
      return Promise.resolve({ ok: false, error: { code: "invalid_entry" } });
    }
    const deleted =
      scope.kind === "document"
        ? deps.store.deleteDocumentGlossary(scope.documentId, cleaned)
        : deps.store.deleteLibraryGlossary(cleaned);
    if (!deleted) {
      return Promise.resolve({ ok: false, error: { code: "not_found" } });
    }
    return Promise.resolve({ ok: true, value: { source: cleaned } });
  };
}
