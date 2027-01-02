import type { QaMessage, QaSession } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { QaUseCaseError } from "../errors.js";
import type { QaUseCaseDeps } from "../use-case-deps.js";

export type GetSession = (
  sessionId: string,
) => Promise<
  Result<
    Readonly<{ session: QaSession; messages: readonly QaMessage[] }>,
    QaUseCaseError
  >
>;

export function createGetSession(deps: QaUseCaseDeps): GetSession {
  return (sessionId) => {
    const session = deps.store.readSession(sessionId);
    if (session === undefined) {
      return Promise.resolve({ ok: false, error: { code: "not_found" } });
    }
    return Promise.resolve({
      ok: true,
      value: { session, messages: deps.store.listMessages(sessionId) },
    });
  };
}
