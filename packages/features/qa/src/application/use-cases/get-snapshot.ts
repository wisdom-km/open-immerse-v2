import type { QaStreamSnapshot } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { QaUseCaseError } from "../errors.js";
import { buildSnapshot } from "../snapshot.js";
import type { QaUseCaseDeps } from "../use-case-deps.js";

export type GetSnapshot = (input: {
  sessionId: string;
  messageId: string;
}) => Promise<Result<QaStreamSnapshot, QaUseCaseError>>;

export function createGetSnapshot(deps: QaUseCaseDeps): GetSnapshot {
  return (input) => {
    const message = deps.store.readMessage(input.messageId);
    if (message === undefined || message.sessionId !== input.sessionId) {
      return Promise.resolve({ ok: false, error: { code: "not_found" } });
    }
    return Promise.resolve({
      ok: true,
      value: buildSnapshot({
        sessionId: message.sessionId,
        messageId: message.id,
        markdown: message.markdown,
        citations: message.citations,
        status: message.status,
        ...(message.error === undefined
          ? {}
          : { errorCode: message.error.code }),
      }),
    });
  };
}
