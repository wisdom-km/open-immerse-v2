import type { QaAskRequest, QaAskResponse, Reservation } from "@oi/contracts";
import { parseJobId } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { QA_CAPABILITY } from "../../domain/versions.js";
import type { QaUseCaseError } from "../errors.js";
import { checkEgressOrRefuse, requireConfigured } from "../guards.js";
import type { QaRuntime } from "../qa-runtime.js";
import { ensureSession, runAskStream, writeUserMessage } from "../run-ask.js";
import { assistantMessage, buildSnapshot } from "../snapshot.js";
import type { QaUseCaseDeps } from "../use-case-deps.js";

export type Ask = (
  request: QaAskRequest,
) => Promise<Result<QaAskResponse, QaUseCaseError>>;

export function createAsk(deps: QaUseCaseDeps, runtime: QaRuntime): Ask {
  return async (request) => startAsk(deps, runtime, request);
}

async function startAsk(
  deps: QaUseCaseDeps,
  runtime: QaRuntime,
  request: QaAskRequest,
): Promise<Result<QaAskResponse, QaUseCaseError>> {
  if (request.question.trim().length === 0) {
    return { ok: false, error: { code: "invalid_request" } };
  }
  const bundle = deps.documents.load(request.documentId);
  if (bundle === undefined) {
    return { ok: false, error: { code: "not_found" } };
  }
  const configured = requireConfigured(deps);
  if (!configured.ok) {
    return configured;
  }
  const consented = await checkEgressOrRefuse(deps, configured.value);
  if (!consented.ok) {
    return consented;
  }
  return reserveAndStart(deps, runtime, request, bundle, configured.value);
}

async function reserveAndStart(
  deps: QaUseCaseDeps,
  runtime: QaRuntime,
  request: QaAskRequest,
  bundle: NonNullable<ReturnType<QaUseCaseDeps["documents"]["load"]>>,
  config: { vendorId: string },
): Promise<Result<QaAskResponse, QaUseCaseError>> {
  const jobId = deps.ids.nextJobId();
  const parsedJob = parseJobId(jobId);
  if (!parsedJob.ok) {
    return { ok: false, error: { code: "invalid_request" } };
  }
  const reserved = await deps.budget.reserve({
    vendorId: config.vendorId,
    capability: QA_CAPABILITY,
    jobId: parsedJob.value,
    documentId: request.documentId,
    requests: 1,
    pages: 0,
    tokens: Math.max(1, request.question.length),
  });
  if (!reserved.ok) {
    return { ok: false, error: { code: reserved.error.code } };
  }
  return launchAsk(deps, runtime, request, bundle, jobId, reserved.value);
}

function launchAsk(
  deps: QaUseCaseDeps,
  runtime: QaRuntime,
  request: QaAskRequest,
  bundle: NonNullable<ReturnType<QaUseCaseDeps["documents"]["load"]>>,
  jobId: string,
  reservation: Reservation,
): Result<QaAskResponse, QaUseCaseError> {
  const sessionId = request.sessionId ?? deps.ids.nextSessionId();
  const userMessageId = deps.ids.nextMessageId();
  const assistantId = deps.ids.nextMessageId();
  ensureSession(deps, request, sessionId);
  writeUserMessage(deps, sessionId, userMessageId, request.question);
  deps.store.writeMessage(
    assistantMessage({
      id: assistantId,
      sessionId,
      markdown: "",
      citations: [],
      status: "streaming",
      createdAt: deps.clock.nowIso(),
    }),
  );
  deps.store.writeJob({
    jobId,
    sessionId,
    messageId: assistantId,
    status: "streaming",
  });
  const running = { cancel: { aborted: false } };
  runtime.running.set(jobId, running);
  deps.events.publish(
    buildSnapshot({
      sessionId,
      messageId: assistantId,
      markdown: "",
      citations: [],
      status: "streaming",
    }),
  );
  void runAskStream(
    deps,
    request,
    bundle,
    { sessionId, assistantId, jobId },
    reservation,
    running,
  ).finally(() => {
    runtime.running.delete(jobId);
    const message = deps.store.readMessage(assistantId);
    if (message !== undefined) {
      deps.store.writeJob({
        jobId,
        sessionId,
        messageId: assistantId,
        status: message.status,
      });
    }
  });
  return {
    ok: true,
    value: {
      jobId: jobId as QaAskResponse["jobId"],
      sessionId: sessionId as QaAskResponse["sessionId"],
      messageId: assistantId as QaAskResponse["messageId"],
    },
  };
}
