import type { Note } from "@oi/contracts";

import type { NotesIpcHandlers } from "../application/notes-ipc.js";
import type { CreateNote } from "../application/use-cases/create-note.js";
import type { DeleteNote } from "../application/use-cases/delete-note.js";
import type { ExportMarkdown } from "../application/use-cases/export-markdown.js";
import type { GetNotesByIds } from "../application/use-cases/get-notes-by-ids.js";
import type { ListNotes } from "../application/use-cases/list-notes.js";
import type { ReanchorNotes } from "../application/use-cases/reanchor-notes.js";
import type { UpdateNote } from "../application/use-cases/update-note.js";
import type { NotesFailure } from "../domain/notes-failure.js";

export type NotesHandlerDeps = Readonly<{
  listNotes: ListNotes;
  createNote: CreateNote;
  updateNote: UpdateNote;
  deleteNote: DeleteNote;
  reanchorNotes: ReanchorNotes;
  exportMarkdown: ExportMarkdown;
  getNotesByIds: GetNotesByIds;
}>;

export function createNotesIpcHandlers(
  deps: NotesHandlerDeps,
): NotesIpcHandlers {
  return {
    list(input) {
      return Promise.resolve(mapList(deps.listNotes(input)));
    },
    create(input) {
      return Promise.resolve(mapNote(deps.createNote(input)));
    },
    update(input) {
      return Promise.resolve(mapNote(deps.updateNote(input)));
    },
    delete(input) {
      return Promise.resolve(mapDelete(deps.deleteNote(input)));
    },
    reanchor(input) {
      return Promise.resolve(mapReanchor(deps.reanchorNotes(input)));
    },
    exportMarkdown(input) {
      return Promise.resolve(mapExport(deps.exportMarkdown(input)));
    },
    getNotesByIds(input) {
      return Promise.resolve(mapNotes(deps.getNotesByIds(input)));
    },
  };
}

function mapList(
  result: ReturnType<ListNotes>,
): Awaited<ReturnType<NotesIpcHandlers["list"]>> {
  if (!result.ok) {
    return fail(result.error);
  }
  return { ok: true, value: result.value.map((view) => view.note) };
}

function mapNote(
  result: ReturnType<CreateNote>,
): Awaited<ReturnType<NotesIpcHandlers["create"]>> {
  if (!result.ok) {
    return fail(result.error);
  }
  return { ok: true, value: result.value };
}

function mapDelete(
  result: ReturnType<DeleteNote>,
): Awaited<ReturnType<NotesIpcHandlers["delete"]>> {
  if (!result.ok) {
    return fail(result.error);
  }
  return { ok: true, value: result.value };
}

function mapReanchor(
  result: ReturnType<ReanchorNotes>,
): Awaited<ReturnType<NotesIpcHandlers["reanchor"]>> {
  if (!result.ok) {
    return fail(result.error);
  }
  return { ok: true, value: { notes: [...result.value] } };
}

function mapExport(
  result: ReturnType<ExportMarkdown>,
): Awaited<ReturnType<NotesIpcHandlers["exportMarkdown"]>> {
  if (!result.ok) {
    return fail(result.error);
  }
  return { ok: true, value: result.value };
}

function mapNotes(
  result: ReturnType<GetNotesByIds>,
): Awaited<ReturnType<NotesIpcHandlers["getNotesByIds"]>> {
  if (!result.ok) {
    return fail(result.error);
  }
  return { ok: true, value: result.value as Note[] };
}

function fail(error: NotesFailure): {
  readonly ok: false;
  readonly error:
    | { readonly code: "not_found"; readonly retryable: false }
    | { readonly code: "handler_threw"; readonly retryable: true };
} {
  if (error.code === "not_found") {
    return { ok: false, error: { code: "not_found", retryable: false } };
  }
  return { ok: false, error: { code: "handler_threw", retryable: true } };
}
