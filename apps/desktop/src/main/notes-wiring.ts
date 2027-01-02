import { renderMarkdown } from "@oi/feature-markdown";
import { createNotesMain, type NotesMain } from "@oi/feature-notes/main";
import type { AppStorage } from "@oi/platform-node";

import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import { createNotesPages } from "./notes-pages.js";

export type NotesHost = {
  readonly handlers: ReadonlyMap<string, IpcCommandHandler>;
  readonly reanchor: (documentId: string) => void;
  readonly exportMarkdown: (
    documentId: string,
  ) => ReturnType<NotesMain["handlers"]["exportMarkdown"]>;
  readonly close: () => void;
};

export function createNotesHost(input: {
  readonly dataRoot: string;
  readonly storage: AppStorage | null;
}): NotesHost {
  const main = createNotesMain({
    dataRoot: input.dataRoot,
    clock: { nowMs: () => Date.now() },
    pages: createNotesPages(input.storage),
    markdown: {
      render(text, context) {
        return renderMarkdown(text, context);
      },
    },
  });
  return {
    handlers: notesCommandHandlers(main),
    reanchor(documentId) {
      void main.handlers.reanchor(
        asReanchor({
          documentId,
        }),
      );
    },
    exportMarkdown(documentId) {
      return main.handlers.exportMarkdown(asExport({ documentId }));
    },
    close() {
      main.close();
    },
  };
}

export function attachNotesHandlers(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  notes: NotesHost,
): ReadonlyMap<string, IpcCommandHandler> {
  const merged = new Map(commands);
  for (const [channel, handler] of notes.handlers) {
    merged.set(channel, handler);
  }
  return merged;
}

function notesCommandHandlers(
  main: NotesMain,
): ReadonlyMap<string, IpcCommandHandler> {
  const handlers = main.handlers;
  return new Map<string, IpcCommandHandler>([
    ["notes.list", (payload) => handlers.list(asList(payload))],
    ["notes.create", (payload) => handlers.create(asCreate(payload))],
    ["notes.update", (payload) => handlers.update(asUpdate(payload))],
    ["notes.delete", (payload) => handlers.delete(asDelete(payload))],
    ["notes.reanchor", (payload) => handlers.reanchor(asReanchor(payload))],
    [
      "notes.exportMarkdown",
      (payload) => handlers.exportMarkdown(asExport(payload)),
    ],
    [
      "notes.getNotesByIds",
      (payload) => handlers.getNotesByIds(asByIds(payload)),
    ],
  ]);
}

function asList(
  payload: unknown,
): Parameters<NotesMain["handlers"]["list"]>[0] {
  return payload as Parameters<NotesMain["handlers"]["list"]>[0];
}

function asCreate(
  payload: unknown,
): Parameters<NotesMain["handlers"]["create"]>[0] {
  return payload as Parameters<NotesMain["handlers"]["create"]>[0];
}

function asUpdate(
  payload: unknown,
): Parameters<NotesMain["handlers"]["update"]>[0] {
  return payload as Parameters<NotesMain["handlers"]["update"]>[0];
}

function asDelete(
  payload: unknown,
): Parameters<NotesMain["handlers"]["delete"]>[0] {
  return payload as Parameters<NotesMain["handlers"]["delete"]>[0];
}

function asReanchor(
  payload: unknown,
): Parameters<NotesMain["handlers"]["reanchor"]>[0] {
  return payload as Parameters<NotesMain["handlers"]["reanchor"]>[0];
}

function asExport(
  payload: unknown,
): Parameters<NotesMain["handlers"]["exportMarkdown"]>[0] {
  return payload as Parameters<NotesMain["handlers"]["exportMarkdown"]>[0];
}

function asByIds(
  payload: unknown,
): Parameters<NotesMain["handlers"]["getNotesByIds"]>[0] {
  return payload as Parameters<NotesMain["handlers"]["getNotesByIds"]>[0];
}
