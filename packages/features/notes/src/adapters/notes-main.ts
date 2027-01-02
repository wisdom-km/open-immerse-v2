import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

import {
  openAppStorage,
  readSliceMigrations,
  type AppStorage,
  type MigrationSource,
} from "@oi/platform-node";

import type { NotesIpcHandlers } from "../application/notes-ipc.js";
import type { AdoptedPagesSource } from "../application/ports/adopted-pages.js";
import type { MarkdownRenderer } from "../application/ports/markdown-renderer.js";
import type { NoteIds } from "../application/ports/note-ids.js";
import type { NotesClock } from "../application/ports/notes-clock.js";
import { createCreateNote } from "../application/use-cases/create-note.js";
import { createDeleteNote } from "../application/use-cases/delete-note.js";
import { createExportMarkdown } from "../application/use-cases/export-markdown.js";
import { createGetNotesByIds } from "../application/use-cases/get-notes-by-ids.js";
import { createListNotes } from "../application/use-cases/list-notes.js";
import { createReanchorNotes } from "../application/use-cases/reanchor-notes.js";
import { createUpdateNote } from "../application/use-cases/update-note.js";
import { createNotesIpcHandlers } from "../application/ipc-handlers.js";
import { createSqliteNotesRepository } from "./sqlite-notes-repository.js";

export type NotesMainOptions = {
  readonly dataRoot: string;
  readonly clock: NotesClock;
  readonly pages: AdoptedPagesSource;
  readonly markdown: MarkdownRenderer;
  readonly ids?: NoteIds;
  readonly migrations?: readonly MigrationSource[] | null;
};

export type NotesMain = {
  readonly handlers: NotesIpcHandlers;
  readonly storage: AppStorage | null;
  readonly close: () => void;
};

type Opened =
  | { readonly ok: true; readonly storage: AppStorage }
  | { readonly ok: false };

export function createNotesMain(options: NotesMainOptions): NotesMain {
  const opened = openNotes(options);
  if (!opened.ok) {
    return {
      handlers: unavailableHandlers(),
      storage: null,
      close() {
        return undefined;
      },
    };
  }
  return {
    handlers: handlersFor(opened.storage, options),
    storage: opened.storage,
    close: closeOnce(opened.storage),
  };
}

function openNotes(options: NotesMainOptions): Opened {
  try {
    return openNotesResult(options);
  } catch {
    return { ok: false };
  }
}

function openNotesResult(options: NotesMainOptions): Opened {
  if (options.migrations === null) {
    return { ok: false };
  }
  const migrations = readSliceMigrations("notes", migrationsDirectory());
  if (!migrations.ok) {
    return { ok: false };
  }
  const opened = openAppStorage({
    dataRoot: options.dataRoot,
    clock: options.clock,
    migrations: [...migrations.value, ...(options.migrations ?? [])],
  });
  if (!opened.ok) {
    return { ok: false };
  }
  return { ok: true, storage: opened.value };
}

function migrationsDirectory(): string {
  return fileURLToPath(new URL("../../migrations", import.meta.url));
}

function handlersFor(
  storage: AppStorage,
  options: NotesMainOptions,
): NotesIpcHandlers {
  const repository = createSqliteNotesRepository(storage);
  const ids = options.ids ?? { next: () => randomUUID() };
  return createNotesIpcHandlers({
    listNotes: createListNotes({
      repository,
      markdown: options.markdown,
    }),
    createNote: createCreateNote({
      repository,
      clock: options.clock,
      ids,
    }),
    updateNote: createUpdateNote({ repository, clock: options.clock }),
    deleteNote: createDeleteNote(repository),
    reanchorNotes: createReanchorNotes({
      repository,
      pages: options.pages,
      clock: options.clock,
    }),
    exportMarkdown: createExportMarkdown(repository),
    getNotesByIds: createGetNotesByIds(repository),
  });
}

function unavailableHandlers(): NotesIpcHandlers {
  return {
    list: () => failed(),
    create: () => failed(),
    update: () => failed(),
    delete: () => failed(),
    reanchor: () => failed(),
    exportMarkdown: () => failed(),
    getNotesByIds: () => failed(),
  };
}

function failed(): Promise<{
  readonly ok: false;
  readonly error: { readonly code: "handler_threw"; readonly retryable: true };
}> {
  return Promise.resolve({
    ok: false,
    error: { code: "handler_threw", retryable: true },
  });
}

function closeOnce(storage: AppStorage): () => void {
  const state = { closed: false };
  return () => {
    if (state.closed) {
      return;
    }
    state.closed = true;
    storage.close();
  };
}
