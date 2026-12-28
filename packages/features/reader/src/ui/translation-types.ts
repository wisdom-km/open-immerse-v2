import type { MdDocument, TranslationBlockView } from "@oi/contracts";

export type TranslationDisplay = TranslationBlockView["display"];
export type TranslationFailureKind =
  TranslationBlockView["latest"]["failureKind"];

export type TranslationBlock = TranslationBlockView;

export type TranslationProgress = Readonly<{
  documentId: string;
  done: number;
  jobId: string;
  step: "recognize" | "translate";
  total: number;
  unit: "pages" | "blocks";
}>;

export type TranslationBlockChanged = Readonly<{
  documentId: string;
  failureKind: TranslationFailureKind;
  revisionId: string;
  sourceBlockId: string;
  status: "success" | "failed" | "retranslating";
  version: number;
}>;

export type CommandFail = Readonly<{ ok: false; code: string }>;

export type TranslationPort = {
  getBlocks(input: {
    readonly documentId: string;
    readonly sourceBlockIds?: readonly string[];
  }): Promise<
    | { readonly ok: true; readonly blocks: readonly TranslationBlock[] }
    | CommandFail
  >;
  startDocument(input: {
    readonly documentId: string;
  }): Promise<{ readonly ok: true; readonly jobId: string } | CommandFail>;
  cancelDocument(input: {
    readonly jobId: string;
  }): Promise<{ readonly ok: true } | CommandFail>;
  retranslateBlock(input: {
    readonly documentId: string;
    readonly sourceBlockId: string;
  }): Promise<{ readonly ok: true } | CommandFail>;
  onProgress(listener: (payload: TranslationProgress) => void): () => void;
  onBlockChanged(
    listener: (payload: TranslationBlockChanged) => void,
  ): () => void;
};

export type { MdDocument };
