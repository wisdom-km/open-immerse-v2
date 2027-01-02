import { Value } from "@sinclair/typebox/value";
import { expect, expectTypeOf, it } from "vitest";

import type { IpcCommandDescriptor } from "../src/ipc/descriptor.js";
import {
  createNote,
  deleteNote,
  exportNotesMarkdown,
  getNotesByIds,
  listNotes,
  notesIpc,
  reanchorNotes,
  updateNote,
  type NotesChannel,
} from "../src/ipc/notes.js";
import { notesIpc as exportedNotesIpc } from "../src/index.js";
import { noteSchema } from "../src/notes.js";

const documentId = "ab".repeat(32);

const note = {
  id: "n1",
  documentId,
  anchor: {
    documentId,
    revisionId: "rev-1",
    page: 1,
    blockId: "b1",
    quote: { exact: "attention" },
    bbox: null,
    sourceTextHash: null,
  },
  quote: "attention",
  body: "对照笔记",
  tags: ["method"],
  anchorStatus: "anchored",
  createdAt: "2027-01-01T00:00:00.000Z",
  updatedAt: "2027-01-01T00:00:00.000Z",
} as const;

it("exposes every notes descriptor after desktop wiring", () => {
  for (const descriptor of notesIpc) {
    expect(descriptor.expose).toBe(true);
  }
  expect(exportedNotesIpc).toBe(notesIpc);
});

it("lists the notes channels", () => {
  expectTypeOf<NotesChannel>().toEqualTypeOf<
    | "notes.list"
    | "notes.create"
    | "notes.update"
    | "notes.delete"
    | "notes.reanchor"
    | "notes.exportMarkdown"
    | "notes.getNotesByIds"
  >();
  expect(notesIpc.map((descriptor) => descriptor.channel)).toEqual([
    "notes.list",
    "notes.create",
    "notes.update",
    "notes.delete",
    "notes.reanchor",
    "notes.exportMarkdown",
    "notes.getNotesByIds",
  ]);
});

it("AC-27 accepts an anchored Note and a needs_reanchor Note", () => {
  expect(Value.Check(noteSchema, note)).toBe(true);
  expect(
    Value.Check(noteSchema, { ...note, anchorStatus: "needs_reanchor" }),
  ).toBe(true);
  expect(Value.Check(noteSchema, { ...note, anchorStatus: "lost" })).toBe(
    false,
  );
  expect(Value.Check(noteSchema, { ...note, id: "" })).toBe(false);
});

it("declares notes command shapes and not_found", () => {
  for (const descriptor of [
    listNotes,
    createNote,
    updateNote,
    deleteNote,
    reanchorNotes,
    exportNotesMarkdown,
    getNotesByIds,
  ]) {
    expectTypeOf(descriptor).toExtend<IpcCommandDescriptor>();
    expect(descriptor.errors.map((error) => error.code)).toEqual([
      "not_found",
      "sender_rejected",
      "invalid_payload",
      "handler_threw",
    ]);
  }
  expect(Value.Check(listNotes.request, { documentId })).toBe(true);
  expect(
    Value.Check(createNote.request, {
      documentId,
      anchor: note.anchor,
      quote: note.quote,
      body: note.body,
      tags: note.tags,
    }),
  ).toBe(true);
  expect(Value.Check(getNotesByIds.request, { ids: ["n1", "n2"] })).toBe(true);
  expect(Value.Check(getNotesByIds.response, [note])).toBe(true);
  expect(
    Value.Check(exportNotesMarkdown.response, { markdown: "# notes\n" }),
  ).toBe(true);
});
