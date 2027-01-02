import type {
  Citation,
  MdDocument,
  QaMessage,
  QaStreamSnapshot,
  QaTurnStatus,
} from "@oi/contracts";
import { renderMarkdown } from "../../../markdown/src/index.js";

import { stripCitationMarkers } from "../domain/citation.js";
import { closedAnswerBlocks, splitStreaming } from "../domain/stream-split.js";

export function buildSnapshot(input: {
  sessionId: string;
  messageId: string;
  markdown: string;
  citations: readonly Citation[];
  status: QaTurnStatus;
  errorCode?: string;
}): QaStreamSnapshot {
  const done = input.status !== "streaming";
  const visible = stripCitationMarkers(input.markdown);
  const split = splitStreaming(visible);
  const closedBlocks = done
    ? [...closedAnswerBlocks(visible)]
    : [...split.closedBlocks];
  const snapshot: QaStreamSnapshot = {
    sessionId: input.sessionId as QaStreamSnapshot["sessionId"],
    messageId: input.messageId as QaStreamSnapshot["messageId"],
    closedBlocks,
    unclosedTail: done ? "" : split.unclosedTail,
    citations: [...input.citations],
    status: input.status,
    done,
  };
  if (input.errorCode !== undefined) {
    return { ...snapshot, error: { code: input.errorCode } };
  }
  return snapshot;
}

export function renderClosedBlocks(
  blocks: readonly string[],
): readonly MdDocument[] {
  return blocks.map((block) => renderMarkdown(block, "answer"));
}

export function assistantMessage(input: {
  id: string;
  sessionId: string;
  markdown: string;
  citations: readonly Citation[];
  status: QaTurnStatus;
  createdAt: string;
  errorCode?: string;
}): QaMessage {
  const message: QaMessage = {
    id: input.id as QaMessage["id"],
    sessionId: input.sessionId as QaMessage["sessionId"],
    role: "assistant",
    markdown: input.markdown,
    citations: [...input.citations],
    status: input.status,
    createdAt: input.createdAt,
  };
  if (input.errorCode !== undefined) {
    return { ...message, error: { code: input.errorCode } };
  }
  return message;
}
