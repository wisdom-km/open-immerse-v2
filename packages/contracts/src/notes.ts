import { Type, type Static } from "@sinclair/typebox";

import { contentAnchorSchema } from "./citation.js";
import type { DocumentId, NoteId } from "./ids.js";
import { libraryEntryIdSchema, libraryTimestampSchema } from "./library.js";

const closed = { additionalProperties: false } as const;

const documentIdSchema = libraryEntryIdSchema as typeof libraryEntryIdSchema & {
  readonly static: DocumentId;
};

const noteIdSchema = Type.String({
  minLength: 1,
}) as ReturnType<typeof Type.String> & { readonly static: NoteId };

export const noteAnchorStatusSchema = Type.Union([
  Type.Literal("anchored"),
  Type.Literal("needs_reanchor"),
]);

/**
 * 笔记记录。稳定 NoteId；含锚点、原文引文、用户正文与标签（AC-27、§4.4）。
 * `needs_reanchor` 对应界面「待重新定位」，不删笔记（AC-08）。
 */
export const noteSchema = Type.Object(
  {
    id: noteIdSchema,
    documentId: documentIdSchema,
    anchor: contentAnchorSchema,
    quote: Type.String(),
    body: Type.String(),
    tags: Type.Array(Type.String()),
    anchorStatus: noteAnchorStatusSchema,
    createdAt: libraryTimestampSchema,
    updatedAt: libraryTimestampSchema,
  },
  closed,
);

export const notesListRequestSchema = Type.Object(
  {
    documentId: documentIdSchema,
  },
  closed,
);

export const notesCreateRequestSchema = Type.Object(
  {
    documentId: documentIdSchema,
    anchor: contentAnchorSchema,
    quote: Type.String(),
    body: Type.String(),
    tags: Type.Array(Type.String()),
  },
  closed,
);

export const notesUpdateRequestSchema = Type.Object(
  {
    id: noteIdSchema,
    body: Type.Optional(Type.String()),
    tags: Type.Optional(Type.Array(Type.String())),
  },
  closed,
);

export const notesDeleteRequestSchema = Type.Object(
  {
    id: noteIdSchema,
  },
  closed,
);

export const notesDeleteResponseSchema = Type.Object(
  {
    id: noteIdSchema,
  },
  closed,
);

export const notesReanchorRequestSchema = Type.Object(
  {
    documentId: documentIdSchema,
  },
  closed,
);

export const notesReanchorResponseSchema = Type.Object(
  {
    notes: Type.Array(noteSchema),
  },
  closed,
);

/** 导出 Markdown 正文。不含路径；保存对话框由后续桌面批次打开。 */
export const notesExportMarkdownRequestSchema = Type.Object(
  {
    documentId: documentIdSchema,
  },
  closed,
);

export const notesExportMarkdownResponseSchema = Type.Object(
  {
    markdown: Type.String(),
  },
  closed,
);

/** 写作预留：按 ID 批量只读（AC-27）。 */
export const notesGetByIdsRequestSchema = Type.Object(
  {
    ids: Type.Array(noteIdSchema),
  },
  closed,
);

export type NoteAnchorStatus = Static<typeof noteAnchorStatusSchema>;
export type Note = Static<typeof noteSchema>;
export type NotesListRequest = Static<typeof notesListRequestSchema>;
export type NotesCreateRequest = Static<typeof notesCreateRequestSchema>;
export type NotesUpdateRequest = Static<typeof notesUpdateRequestSchema>;
export type NotesDeleteRequest = Static<typeof notesDeleteRequestSchema>;
export type NotesReanchorRequest = Static<typeof notesReanchorRequestSchema>;
export type NotesExportMarkdownRequest = Static<
  typeof notesExportMarkdownRequestSchema
>;
export type NotesGetByIdsRequest = Static<typeof notesGetByIdsRequestSchema>;
