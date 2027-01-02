import type {
  Citation,
  QaJobRecord,
  QaMessage,
  QaSession,
  QaTurnStatus,
} from "../application/ports/qa-store.js";

const STATUSES: readonly QaTurnStatus[] = [
  "streaming",
  "completed",
  "cancelled",
  "failed",
];

export function sessionFromRow(
  row: Record<string, unknown>,
): QaSession | undefined {
  const id = asString(row["id"]);
  const documentId = asString(row["document_id"]);
  const createdAt = asString(row["created_at"]);
  const updatedAt = asString(row["updated_at"]);
  if (
    id === undefined ||
    documentId === undefined ||
    createdAt === undefined ||
    updatedAt === undefined
  ) {
    return undefined;
  }
  return {
    id: id as QaSession["id"],
    documentId: documentId as QaSession["documentId"],
    createdAt,
    updatedAt,
  };
}

export function messageFromRow(
  row: Record<string, unknown>,
): QaMessage | undefined {
  const id = asString(row["id"]);
  const sessionId = asString(row["session_id"]);
  const role = asRole(row["role"]);
  const markdown = asMarkdown(row["markdown"]);
  const citations = parseCitations(row["citations_json"]);
  const status = asStatus(row["status"]);
  const createdAt = asString(row["created_at"]);
  if (
    id === undefined ||
    sessionId === undefined ||
    role === undefined ||
    markdown === undefined ||
    citations === undefined ||
    status === undefined ||
    createdAt === undefined
  ) {
    return undefined;
  }
  const message: QaMessage = {
    id: id as QaMessage["id"],
    sessionId: sessionId as QaMessage["sessionId"],
    role,
    markdown,
    citations,
    status,
    createdAt,
  };
  const errorCode = asString(row["error_code"]);
  if (errorCode !== undefined) {
    return { ...message, error: { code: errorCode } };
  }
  return message;
}

export function jobFromRow(
  row: Record<string, unknown>,
): QaJobRecord | undefined {
  const jobId = asString(row["job_id"]);
  const sessionId = asString(row["session_id"]);
  const messageId = asString(row["message_id"]);
  const status = asStatus(row["status"]);
  if (
    jobId === undefined ||
    sessionId === undefined ||
    messageId === undefined ||
    status === undefined
  ) {
    return undefined;
  }
  return { jobId, sessionId, messageId, status };
}

function parseCitations(value: unknown): Citation[] | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as Citation[]) : undefined;
  } catch {
    return undefined;
  }
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function asMarkdown(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asRole(value: unknown): QaMessage["role"] | undefined {
  return value === "user" || value === "assistant" ? value : undefined;
}

function asStatus(value: unknown): QaTurnStatus | undefined {
  return STATUSES.find((status) => status === value);
}
