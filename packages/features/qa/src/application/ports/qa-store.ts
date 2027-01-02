import type {
  Citation,
  QaMessage,
  QaSession,
  QaTurnStatus,
} from "@oi/contracts";

export type { Citation, QaMessage, QaSession, QaTurnStatus };

export type QaJobRecord = Readonly<{
  jobId: string;
  sessionId: string;
  messageId: string;
  status: QaTurnStatus;
}>;

export interface QaStore {
  listSessions(documentId: string): readonly QaSession[];
  readSession(sessionId: string): QaSession | undefined;
  writeSession(session: QaSession): void;
  listMessages(sessionId: string): readonly QaMessage[];
  readMessage(messageId: string): QaMessage | undefined;
  writeMessage(message: QaMessage): void;
  writeJob(job: QaJobRecord): void;
  readJob(jobId: string): QaJobRecord | undefined;
}
