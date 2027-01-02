export { applyReanchor, decideReanchor } from "./domain/anchor-match.js";
export type { ReanchorBlock, ReanchorDecision } from "./domain/anchor-match.js";
export { exportNotesMarkdown } from "./domain/markdown-export.js";
export {
  createNoteRecord,
  noteInvariantsHold,
  parseDocumentId,
  parseNoteId,
  updateNoteRecord,
  withAnchorStatus,
} from "./domain/note.js";
export type { NoteDraft, NotePatch } from "./domain/note.js";
export { notesFailure } from "./domain/notes-failure.js";
export type { NotesCode, NotesFailure } from "./domain/notes-failure.js";
export type { NoteView } from "./application/note-view.js";
export type { NotesIpcHandlers } from "./application/notes-ipc.js";
export type { AdoptedPagesSource } from "./application/ports/adopted-pages.js";
export type { MarkdownRenderer } from "./application/ports/markdown-renderer.js";
export type { NoteIds } from "./application/ports/note-ids.js";
export type { NotesClock } from "./application/ports/notes-clock.js";
export type { NotesRepository } from "./application/ports/notes-repository.js";
export { createCreateNote } from "./application/use-cases/create-note.js";
export type {
  CreateNote,
  CreateNoteDeps,
} from "./application/use-cases/create-note.js";
export { createUpdateNote } from "./application/use-cases/update-note.js";
export type { UpdateNote } from "./application/use-cases/update-note.js";
export { createDeleteNote } from "./application/use-cases/delete-note.js";
export type { DeleteNote } from "./application/use-cases/delete-note.js";
export { createListNotes } from "./application/use-cases/list-notes.js";
export type { ListNotes } from "./application/use-cases/list-notes.js";
export { createReanchorNotes } from "./application/use-cases/reanchor-notes.js";
export type {
  ReanchorNotes,
  ReanchorNotesDeps,
} from "./application/use-cases/reanchor-notes.js";
export { createExportMarkdown } from "./application/use-cases/export-markdown.js";
export type { ExportMarkdown } from "./application/use-cases/export-markdown.js";
export { createGetNotesByIds } from "./application/use-cases/get-notes-by-ids.js";
export type { GetNotesByIds } from "./application/use-cases/get-notes-by-ids.js";
export { createNotesIpcHandlers } from "./application/ipc-handlers.js";
export type { NotesHandlerDeps } from "./application/ipc-handlers.js";
