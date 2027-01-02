import type {
  QaAskRequest,
  QaMessage,
  QaSession,
  Reservation,
  UsageReport,
} from "@oi/contracts";

import { citationsFromAnswer } from "../domain/citation.js";
import {
  acceptsImagesFromVision,
  selectQaContext,
} from "../domain/context-selection.js";
import type { QaDocumentBundle } from "./ports/qa-document.js";
import { assistantMessage, buildSnapshot } from "./snapshot.js";
import type { QaUseCaseDeps } from "./use-case-deps.js";

export type RunningAsk = {
  cancel: { aborted: boolean };
};

export async function runAskStream(
  deps: QaUseCaseDeps,
  request: QaAskRequest,
  bundle: QaDocumentBundle,
  ids: { sessionId: string; assistantId: string; jobId: string },
  reservation: Reservation,
  running: RunningAsk,
): Promise<void> {
  const context = selectedContext(deps, bundle);
  let markdown = "";
  let usage: UsageReport = { requests: 1, pages: 0, tokens: "unknown" };
  try {
    for await (const chunk of deps.provider.ask(
      {
        question: questionWithQuote(request),
        context,
        history: historyOf(deps, ids.sessionId),
        reservation,
      },
      running.cancel,
    )) {
      if (running.cancel.aborted) {
        await finishCancelled(deps, ids, markdown, reservation, usage);
        return;
      }
      if (!chunk.ok) {
        await finishFailed(
          deps,
          ids,
          markdown,
          reservation,
          usage,
          chunk.error.kind,
        );
        return;
      }
      markdown += chunk.value.textDelta;
      if (chunk.value.usage !== undefined) {
        usage = chunk.value.usage;
      }
      publishStreaming(deps, ids, markdown);
    }
    if (running.cancel.aborted) {
      await finishCancelled(deps, ids, markdown, reservation, usage);
      return;
    }
    await finishCompleted(deps, ids, markdown, bundle, reservation, usage);
  } catch {
    if (running.cancel.aborted) {
      await finishCancelled(deps, ids, markdown, reservation, usage);
      return;
    }
    await finishFailed(
      deps,
      ids,
      markdown,
      reservation,
      usage,
      "service_failed",
    );
  }
}

export function ensureSession(
  deps: QaUseCaseDeps,
  request: QaAskRequest,
  sessionId: string,
): QaSession {
  const existing =
    request.sessionId === undefined
      ? undefined
      : deps.store.readSession(request.sessionId);
  if (existing !== undefined) {
    const updated = { ...existing, updatedAt: deps.clock.nowIso() };
    deps.store.writeSession(updated);
    return updated;
  }
  const created: QaSession = {
    id: sessionId as QaSession["id"],
    documentId: request.documentId,
    createdAt: deps.clock.nowIso(),
    updatedAt: deps.clock.nowIso(),
  };
  deps.store.writeSession(created);
  return created;
}

export function writeUserMessage(
  deps: QaUseCaseDeps,
  sessionId: string,
  messageId: string,
  question: string,
): void {
  const message: QaMessage = {
    id: messageId as QaMessage["id"],
    sessionId: sessionId as QaMessage["sessionId"],
    role: "user",
    markdown: question,
    citations: [],
    status: "completed",
    createdAt: deps.clock.nowIso(),
  };
  deps.store.writeMessage(message);
}

function selectedContext(deps: QaUseCaseDeps, bundle: QaDocumentBundle) {
  const vision = deps.config.current()?.vision;
  return selectQaContext(
    {
      ...deps.provider.capabilities(),
      acceptsImages: acceptsImagesFromVision(vision),
    },
    bundle.facts,
  );
}

function questionWithQuote(request: QaAskRequest): string {
  const exact = selectedQuoteExact(request);
  if (exact === undefined) {
    return request.question;
  }
  return `${request.question}\n\n引文：${exact}`;
}

function selectedQuoteExact(request: QaAskRequest): string | undefined {
  const fromAnchor = request.quote?.quote.exact.trim() ?? "";
  if (fromAnchor.length > 0) {
    return fromAnchor;
  }
  const fromContext = request.context.text.trim();
  return fromContext.length > 0 ? fromContext : undefined;
}

function historyOf(
  deps: QaUseCaseDeps,
  sessionId: string,
): readonly { role: "user" | "assistant"; markdown: string }[] {
  const prior = deps.store
    .listMessages(sessionId)
    .filter((message) => message.status !== "streaming");
  const withoutCurrent =
    prior.at(-1)?.role === "user" ? prior.slice(0, -1) : prior;
  return withoutCurrent.map((message) => ({
    role: message.role,
    markdown: message.markdown,
  }));
}

function publishStreaming(
  deps: QaUseCaseDeps,
  ids: { sessionId: string; assistantId: string; jobId: string },
  markdown: string,
): void {
  persistAssistant(deps, ids, markdown, [], "streaming");
}

async function finishCompleted(
  deps: QaUseCaseDeps,
  ids: { sessionId: string; assistantId: string; jobId: string },
  markdown: string,
  bundle: QaDocumentBundle,
  reservation: Reservation,
  usage: UsageReport,
): Promise<void> {
  persistAssistant(
    deps,
    ids,
    markdown,
    citationsFromAnswer(markdown, bundle.catalog),
    "completed",
  );
  await deps.budget.settle(reservation.id, usage);
}

async function finishCancelled(
  deps: QaUseCaseDeps,
  ids: { sessionId: string; assistantId: string; jobId: string },
  markdown: string,
  reservation: Reservation,
  usage: UsageReport,
): Promise<void> {
  persistAssistant(deps, ids, markdown, [], "cancelled", "cancelled");
  await settleOrRelease(deps, reservation, markdown, usage);
}

async function finishFailed(
  deps: QaUseCaseDeps,
  ids: { sessionId: string; assistantId: string; jobId: string },
  markdown: string,
  reservation: Reservation,
  usage: UsageReport,
  code: string,
): Promise<void> {
  persistAssistant(deps, ids, markdown, [], "failed", code);
  await settleOrRelease(deps, reservation, markdown, usage);
}

async function settleOrRelease(
  deps: QaUseCaseDeps,
  reservation: Reservation,
  markdown: string,
  usage: UsageReport,
): Promise<void> {
  if (markdown.length === 0) {
    await deps.budget.release(reservation.id);
    return;
  }
  await deps.budget.settle(reservation.id, usage);
}

function persistAssistant(
  deps: QaUseCaseDeps,
  ids: { sessionId: string; assistantId: string; jobId: string },
  markdown: string,
  citations: ReturnType<typeof citationsFromAnswer>,
  status: "streaming" | "completed" | "cancelled" | "failed",
  errorCode?: string,
): void {
  deps.store.writeMessage(
    assistantMessage({
      id: ids.assistantId,
      sessionId: ids.sessionId,
      markdown,
      citations,
      status,
      createdAt: deps.clock.nowIso(),
      ...(errorCode === undefined ? {} : { errorCode }),
    }),
  );
  deps.store.writeJob({
    jobId: ids.jobId,
    sessionId: ids.sessionId,
    messageId: ids.assistantId,
    status,
  });
  deps.events.publish(
    buildSnapshot({
      sessionId: ids.sessionId,
      messageId: ids.assistantId,
      markdown,
      citations,
      status,
      ...(errorCode === undefined ? {} : { errorCode }),
    }),
  );
}
