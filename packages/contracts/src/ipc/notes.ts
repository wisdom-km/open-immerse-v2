import { Type } from "@sinclair/typebox";

import {
  noteSchema,
  notesCreateRequestSchema,
  notesDeleteRequestSchema,
  notesDeleteResponseSchema,
  notesExportMarkdownRequestSchema,
  notesExportMarkdownResponseSchema,
  notesGetByIdsRequestSchema,
  notesListRequestSchema,
  notesReanchorRequestSchema,
  notesReanchorResponseSchema,
  notesUpdateRequestSchema,
} from "../notes.js";
import type { IpcCommandResult } from "./descriptor.js";
import { NOT_FOUND, ipcTransportErrors } from "./error-codes.js";

const notFound = { code: NOT_FOUND, retryable: false as const };

const readErrors = [notFound, ...ipcTransportErrors] as const;
const writeErrors = [notFound, ...ipcTransportErrors] as const;

/** 本批只定义契约。桌面 handler 未接，expose 一律 false。 */
export const listNotes = {
  channel: "notes.list" as const,
  kind: "command" as const,
  request: notesListRequestSchema,
  response: Type.Array(noteSchema),
  errors: readErrors,
  idempotent: true as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const createNote = {
  channel: "notes.create" as const,
  kind: "command" as const,
  request: notesCreateRequestSchema,
  response: noteSchema,
  errors: writeErrors,
  idempotent: false as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const updateNote = {
  channel: "notes.update" as const,
  kind: "command" as const,
  request: notesUpdateRequestSchema,
  response: noteSchema,
  errors: writeErrors,
  idempotent: false as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const deleteNote = {
  channel: "notes.delete" as const,
  kind: "command" as const,
  request: notesDeleteRequestSchema,
  response: notesDeleteResponseSchema,
  errors: writeErrors,
  idempotent: false as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const reanchorNotes = {
  channel: "notes.reanchor" as const,
  kind: "command" as const,
  request: notesReanchorRequestSchema,
  response: notesReanchorResponseSchema,
  errors: readErrors,
  idempotent: false as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const exportNotesMarkdown = {
  channel: "notes.exportMarkdown" as const,
  kind: "command" as const,
  request: notesExportMarkdownRequestSchema,
  response: notesExportMarkdownResponseSchema,
  errors: readErrors,
  idempotent: true as const,
  expose: false as const,
  transport: "invoke" as const,
};

/** 写作预留：按 ID 批量只读（AC-27）。 */
export const getNotesByIds = {
  channel: "notes.getNotesByIds" as const,
  kind: "command" as const,
  request: notesGetByIdsRequestSchema,
  response: Type.Array(noteSchema),
  errors: readErrors,
  idempotent: true as const,
  expose: false as const,
  transport: "invoke" as const,
};

export const notesIpc = [
  listNotes,
  createNote,
  updateNote,
  deleteNote,
  reanchorNotes,
  exportNotesMarkdown,
  getNotesByIds,
] as const;

type NotesCommand = Extract<
  (typeof notesIpc)[number],
  { readonly kind: "command" }
>;

type NotesOperation<Channel extends string> =
  Channel extends `notes.${infer Name}`
    ? Name extends `${string}.${string}`
      ? never
      : Name
    : never;

export type NotesCommands = {
  [Command in NotesCommand as NotesOperation<
    Command["channel"]
  >]: IpcCommandResult<Command>;
};

export type NotesChannel = (typeof notesIpc)[number]["channel"];
