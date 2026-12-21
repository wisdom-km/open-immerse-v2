import type { GlossaryEntry } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { TermUseCaseError } from "../errors.js";
import { normalizeGlossaryEntry } from "../glossary-entry.js";
import type { TermUseCaseDeps } from "../use-case-deps.js";

export type GlossaryScope =
  | Readonly<{ kind: "library" }>
  | Readonly<{ kind: "document"; documentId: string }>;

export type AddGlossaryEntry = (
  entry: GlossaryEntry,
  scope?: GlossaryScope,
) => Promise<Result<GlossaryEntry, TermUseCaseError>>;

/** IPC `terms.addGlossaryEntry` 没有 documentId，缺省写入文献库级。 */
export function createAddGlossaryEntry(
  deps: TermUseCaseDeps,
): AddGlossaryEntry {
  return (entry, scope = { kind: "library" }) => {
    const normalized = normalizeGlossaryEntry(entry);
    if (normalized === undefined) {
      return Promise.resolve({ ok: false, error: { code: "invalid_entry" } });
    }
    if (scope.kind === "document") {
      deps.store.upsertDocumentGlossary(scope.documentId, normalized);
    } else {
      deps.store.upsertLibraryGlossary(normalized);
    }
    return Promise.resolve({ ok: true, value: normalized });
  };
}
