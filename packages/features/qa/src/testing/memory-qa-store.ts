import type { QaMessage, QaSession } from "@oi/contracts";

import type { QaJobRecord, QaStore } from "../application/ports/qa-store.js";

export function createMemoryQaStore(): QaStore {
  const sessions = new Map<string, QaSession>();
  const messages = new Map<string, QaMessage>();
  const jobs = new Map<string, QaJobRecord>();
  return {
    listSessions(documentId) {
      return [...sessions.values()]
        .filter((session) => session.documentId === documentId)
        .sort((left, right) => left.updatedAt.localeCompare(right.updatedAt));
    },
    readSession(sessionId) {
      return sessions.get(sessionId);
    },
    writeSession(session) {
      sessions.set(session.id, session);
    },
    listMessages(sessionId) {
      return [...messages.values()]
        .filter((message) => message.sessionId === sessionId)
        .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
    },
    readMessage(messageId) {
      return messages.get(messageId);
    },
    writeMessage(message) {
      messages.set(message.id, message);
    },
    writeJob(job) {
      jobs.set(job.jobId, job);
    },
    readJob(jobId) {
      return jobs.get(jobId);
    },
  };
}
