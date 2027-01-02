import type { QaSession } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { QaUseCaseError } from "../errors.js";
import type { QaUseCaseDeps } from "../use-case-deps.js";

export type ListSessions = (
  documentId: string,
) => Promise<Result<readonly QaSession[], QaUseCaseError>>;

export function createListSessions(deps: QaUseCaseDeps): ListSessions {
  return (documentId) =>
    Promise.resolve({ ok: true, value: deps.store.listSessions(documentId) });
}
