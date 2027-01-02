import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import { attachNotesHandlers, type NotesHost } from "./notes-wiring.js";
import { attachQaHandlers, type QaHost } from "./qa-wiring.js";

export type OpenDocumentSession = {
  documentId: string | undefined;
};

export function attachM5Handlers(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  notes: NotesHost,
  qa: QaHost,
  session: OpenDocumentSession,
): ReadonlyMap<string, IpcCommandHandler> {
  const withNotes = attachNotesHandlers(commands, notes);
  const withQa = attachQaHandlers(withNotes, qa);
  return rememberOpenDocument(withQa, session);
}

function rememberOpenDocument(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  session: OpenDocumentSession,
): ReadonlyMap<string, IpcCommandHandler> {
  const open = commands.get("ingest.openDocument");
  if (open === undefined) {
    return commands;
  }
  const merged = new Map(commands);
  merged.set("ingest.openDocument", async (payload, context) => {
    const result = await open(payload, context);
    const id = documentIdOf(payload);
    if (isOk(result) && id !== undefined) {
      session.documentId = id;
    }
    return result;
  });
  return merged;
}

function documentIdOf(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null || !("id" in payload)) {
    return undefined;
  }
  return typeof payload.id === "string" && payload.id.length > 0
    ? payload.id
    : undefined;
}

function isOk(result: unknown): boolean {
  return (
    typeof result === "object" &&
    result !== null &&
    "ok" in result &&
    result.ok === true
  );
}
