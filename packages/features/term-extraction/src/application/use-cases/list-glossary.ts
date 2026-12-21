import type { GlossaryEntry } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { resolveGlossaryConflict } from "../../domain/term-merge.js";
import type { TermUseCaseError } from "../errors.js";
import { loadTextLayer } from "../snapshot.js";
import type { TermUseCaseDeps } from "../use-case-deps.js";

export type ListGlossary = (
  documentId: string,
) => Promise<Result<readonly GlossaryEntry[], TermUseCaseError>>;

export function createListGlossary(deps: TermUseCaseDeps): ListGlossary {
  return async (documentId) => {
    const layer = await loadTextLayer(deps, documentId);
    if (layer === undefined) {
      return { ok: false, error: { code: "not_found" } };
    }
    return {
      ok: true,
      value: resolveGlossaryConflict(
        deps.store.listDocumentGlossary(documentId),
        deps.store.listLibraryGlossary(),
      ),
    };
  };
}
