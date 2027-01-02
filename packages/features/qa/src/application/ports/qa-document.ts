import type { CitationCatalog } from "../../domain/citation.js";
import type { QaContextFacts } from "../../domain/context-selection.js";

export type QaDocumentBundle = Readonly<{
  catalog: CitationCatalog;
  facts: QaContextFacts;
}>;

export interface QaDocumentSource {
  load(documentId: string): QaDocumentBundle | undefined;
}
