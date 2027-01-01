import type { GlossaryAddResult, GlossaryEntry } from "@oi/contracts";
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
) => Promise<Result<GlossaryAddResult, TermUseCaseError>>;

/** IPC `terms.addGlossaryEntry` 没有 documentId，缺省写入文献库级。 */
export function createAddGlossaryEntry(
  deps: TermUseCaseDeps,
): AddGlossaryEntry {
  return (entry, scope = { kind: "library" }) => {
    const normalized = normalizeGlossaryEntry(entry);
    if (normalized === undefined) {
      return Promise.resolve({ ok: false, error: { code: "invalid_entry" } });
    }
    const existing =
      scope.kind === "document"
        ? deps.store.readDocumentGlossary(scope.documentId, normalized.source)
        : deps.store.readLibraryGlossary(normalized.source);
    if (existing !== undefined) {
      return Promise.resolve({
        ok: true,
        value: { kind: "conflict", existingTarget: existing.target },
      });
    }
    const inserted =
      scope.kind === "document"
        ? deps.store.insertDocumentGlossary(scope.documentId, normalized)
        : deps.store.insertLibraryGlossary(normalized);
    if (!inserted) {
      const raced =
        scope.kind === "document"
          ? deps.store.readDocumentGlossary(scope.documentId, normalized.source)
          : deps.store.readLibraryGlossary(normalized.source);
      return Promise.resolve({
        ok: true,
        value: {
          kind: "conflict",
          existingTarget: raced?.target ?? normalized.target,
        },
      });
    }
    return Promise.resolve({
      ok: true,
      value: { kind: "added", entry: normalized },
    });
  };
}
