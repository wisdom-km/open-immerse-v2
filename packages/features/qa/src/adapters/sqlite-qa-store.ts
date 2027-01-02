import type { QaMessage, QaSession } from "@oi/contracts";
import type { AppStorage } from "@oi/platform-node";

import type { QaJobRecord, QaStore } from "../application/ports/qa-store.js";
import {
  jobFromRow,
  messageFromRow,
  sessionFromRow,
} from "./sqlite-qa-rows.js";

export function createSqliteQaStore(storage: AppStorage): QaStore {
  return {
    listSessions(documentId) {
      return storage
        .queryAll(
          "SELECT id, document_id, created_at, updated_at FROM qa_sessions WHERE document_id = ? ORDER BY updated_at",
          [documentId],
        )
        .map(sessionFromRow)
        .filter((session): session is QaSession => session !== undefined);
    },
    readSession(sessionId) {
      const row = storage.query(
        "SELECT id, document_id, created_at, updated_at FROM qa_sessions WHERE id = ?",
        [sessionId],
      );
      return row === undefined ? undefined : sessionFromRow(row);
    },
    writeSession(session) {
      storage.execute(
        `INSERT INTO qa_sessions (id, document_id, created_at, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at`,
        [session.id, session.documentId, session.createdAt, session.updatedAt],
      );
    },
    listMessages(sessionId) {
      return storage
        .queryAll(
          `SELECT id, session_id, role, markdown, citations_json, status, error_code, created_at
           FROM qa_messages WHERE session_id = ? ORDER BY created_at, id`,
          [sessionId],
        )
        .map(messageFromRow)
        .filter((message): message is QaMessage => message !== undefined);
    },
    readMessage(messageId) {
      const row = storage.query(
        `SELECT id, session_id, role, markdown, citations_json, status, error_code, created_at
         FROM qa_messages WHERE id = ?`,
        [messageId],
      );
      return row === undefined ? undefined : messageFromRow(row);
    },
    writeMessage(message) {
      storage.execute(
        `INSERT INTO qa_messages
           (id, session_id, role, markdown, citations_json, status, error_code, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           markdown = excluded.markdown,
           citations_json = excluded.citations_json,
           status = excluded.status,
           error_code = excluded.error_code`,
        [
          message.id,
          message.sessionId,
          message.role,
          message.markdown,
          JSON.stringify(message.citations),
          message.status,
          message.error?.code ?? null,
          message.createdAt,
        ],
      );
    },
    writeJob(job) {
      storage.execute(
        `INSERT INTO qa_jobs (job_id, session_id, message_id, status)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(job_id) DO UPDATE SET status = excluded.status`,
        [job.jobId, job.sessionId, job.messageId, job.status],
      );
    },
    readJob(jobId) {
      const row = storage.query(
        "SELECT job_id, session_id, message_id, status FROM qa_jobs WHERE job_id = ?",
        [jobId],
      );
      return row === undefined ? undefined : jobFromRow(row);
    },
  };
}

export type { QaJobRecord };
