import type { GlossaryEntry } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { TermUseCaseError } from "../errors.js";
import { normalizeGlossaryEntry } from "../glossary-entry.js";
import type { GlossaryScope } from "./add-glossary-entry.js";
import type { TermUseCaseDeps } from "../use-case-deps.js";

export type UpdateGlossaryEntry = (
  entry: GlossaryEntry,
  scope?: GlossaryScope,
) => Promise<Result<GlossaryEntry, TermUseCaseError>>;

export function createUpdateGlossaryEntry(
  deps: TermUseCaseDeps,
): UpdateGlossaryEntry {
  return (entry, scope = { kind: "library" }) => {
    const normalized = normalizeGlossaryEntry(entry);
    if (normalized === undefined) {
      return Promise.resolve({ ok: false, error: { code: "invalid_entry" } });
    }
    const updated =
      scope.kind === "document"
        ? deps.store.updateDocumentGlossary(scope.documentId, normalized)
        : deps.store.updateLibraryGlossary(normalized);
    if (!updated) {
      return Promise.resolve({ ok: false, error: { code: "not_found" } });
    }
    return Promise.resolve({ ok: true, value: normalized });
  };
}
