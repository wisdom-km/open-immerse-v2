import type { DocTerm, GlossaryEntry } from "@oi/contracts";

export type { TermDomain } from "@oi/contracts";
export type { DocTerm, GlossaryEntry };

import type { TermFailureKind } from "../../domain/failure-kind.js";
import type { StoredTermsStatus } from "../../domain/terms-state.js";

export type StoredDocumentTerms = Readonly<{
  documentId: string;
  status: StoredTermsStatus;
  jobId: string | null;
  pagesDone: number;
  pagesTotal: number;
  spent: number | "unknown";
  failureKind: TermFailureKind | null;
  extractorVersion: string | null;
  consent: "none" | "once" | "always_vendor";
  terms: readonly DocTerm[];
  completedPages: readonly number[];
}>;

export type TermStore = {
  readDocument(documentId: string): StoredDocumentTerms | undefined;
  writeDocument(record: StoredDocumentTerms): void;
  listLibraryGlossary(): readonly GlossaryEntry[];
  listDocumentGlossary(documentId: string): readonly GlossaryEntry[];
  readLibraryGlossary(source: string): GlossaryEntry | undefined;
  readDocumentGlossary(
    documentId: string,
    source: string,
  ): GlossaryEntry | undefined;
  insertLibraryGlossary(entry: GlossaryEntry): boolean;
  insertDocumentGlossary(documentId: string, entry: GlossaryEntry): boolean;
  upsertLibraryGlossary(entry: GlossaryEntry): void;
  upsertDocumentGlossary(documentId: string, entry: GlossaryEntry): void;
  updateLibraryGlossary(entry: GlossaryEntry): boolean;
  updateDocumentGlossary(documentId: string, entry: GlossaryEntry): boolean;
  deleteLibraryGlossary(source: string): boolean;
  deleteDocumentGlossary(documentId: string, source: string): boolean;
  hasAlwaysVendor(vendorId: string): boolean;
  addAlwaysVendor(vendorId: string): void;
};
