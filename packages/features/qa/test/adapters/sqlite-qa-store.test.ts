import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { openAppStorage, readSliceMigrations } from "@oi/platform-node";
import { expect, it } from "vitest";

import {
  applyQaMigrations,
  createSqliteQaStore,
  qaMigrationsDirectory,
} from "../../src/adapters/index.js";
import { DOCUMENT_ID } from "../../src/testing/index.js";

it("persists qa sessions, messages, citations and terminal status", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-qa-"));
  try {
    const first = openQa(root);
    applyQaMigrations(first);
    const tables = first.queryAll(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'qa_%' ORDER BY name",
    );
    expect(tables.map((row) => row.name)).toEqual([
      "qa_jobs",
      "qa_messages",
      "qa_sessions",
    ]);
    const store = createSqliteQaStore(first);
    store.writeSession({
      id: "session-1" as never,
      documentId: DOCUMENT_ID as never,
      createdAt: "2027-01-02T00:00:00.000Z",
      updatedAt: "2027-01-02T00:00:00.000Z",
    });
    store.writeMessage({
      id: "message-1" as never,
      sessionId: "session-1" as never,
      role: "assistant",
      markdown: "完成",
      citations: [
        {
          id: "cite-1" as never,
          status: "unverified",
          excerpt: "nowhere",
          documentId: DOCUMENT_ID as never,
          title: "Attention",
          authors: ["A. Author"],
          year: 2017,
          doi: null,
          arxivId: null,
          arxivVersion: null,
        },
      ],
      status: "failed",
      error: { code: "service_failed" },
      createdAt: "2027-01-02T00:00:00.000Z",
    });
    first.close();

    const second = openQa(root);
    const reopened = createSqliteQaStore(second);
    expect(reopened.listSessions(DOCUMENT_ID)).toHaveLength(1);
    const message = reopened.readMessage("message-1");
    expect(message?.status).toBe("failed");
    expect(message?.error?.code).toBe("service_failed");
    expect(message?.citations[0]?.status).toBe("unverified");
    second.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("reads an assistant message whose markdown is still empty", () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-qa-empty-"));
  try {
    const storage = openQa(root);
    applyQaMigrations(storage);
    const store = createSqliteQaStore(storage);
    store.writeSession({
      id: "session-empty" as never,
      documentId: DOCUMENT_ID as never,
      createdAt: "2027-01-02T00:00:00.000Z",
      updatedAt: "2027-01-02T00:00:00.000Z",
    });
    store.writeMessage({
      id: "message-empty" as never,
      sessionId: "session-empty" as never,
      role: "assistant",
      markdown: "",
      citations: [],
      status: "streaming",
      createdAt: "2027-01-02T00:00:00.000Z",
    });
    const message = store.readMessage("message-empty");
    expect(message?.markdown).toBe("");
    expect(message?.status).toBe("streaming");
    expect(store.listMessages("session-empty")).toHaveLength(1);
    storage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function openQa(root: string) {
  const migrations = readSliceMigrations("qa", qaMigrationsDirectory());
  if (!migrations.ok) {
    throw new Error(migrations.error.code);
  }
  const opened = openAppStorage({
    dataRoot: root,
    clock: { nowMs: () => 1_700_000_000_000 },
    migrations: migrations.value,
  });
  if (!opened.ok) {
    throw new Error(opened.error.code);
  }
  return opened.value;
}
