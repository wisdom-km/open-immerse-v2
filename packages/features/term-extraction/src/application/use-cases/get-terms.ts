import type { TermsState } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { TermUseCaseError } from "../errors.js";
import { buildTermsState, loadTextLayer } from "../snapshot.js";
import type { TermUseCaseDeps } from "../use-case-deps.js";

export type GetTerms = (
  documentId: string,
) => Promise<Result<TermsState, TermUseCaseError>>;

export function createGetTerms(deps: TermUseCaseDeps): GetTerms {
  return async (documentId) => {
    const layer = await loadTextLayer(deps, documentId);
    if (layer === undefined) {
      return { ok: false, error: { code: "not_found" } };
    }
    return { ok: true, value: await buildTermsState(deps, documentId, layer) };
  };
}
