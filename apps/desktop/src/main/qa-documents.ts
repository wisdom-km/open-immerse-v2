import type { LibraryMain } from "@oi/feature-library/main";
import type { QaMainDeps } from "@oi/feature-qa/adapters";
import type { AppStorage } from "@oi/platform-node";

import { createAdoptedPageStore } from "./adopted-page-store.js";

type QaBundle = NonNullable<ReturnType<QaMainDeps["documents"]["load"]>>;
type QaCatalog = QaBundle["catalog"];
type BibliographicRecord = QaCatalog["bibliographic"];

export function createQaDocuments(
  storage: AppStorage,
  main: LibraryMain,
): QaMainDeps["documents"] {
  const store = createAdoptedPageStore(storage);
  return {
    load(documentId) {
      const listed = store.listAdoptedPages(documentId);
      if (!listed.ok) {
        return undefined;
      }
      const pages = listed.value;
      const revisionId = pages[0]?.revisionId ?? "text-layer";
      return {
        catalog: {
          documentId: documentId as QaCatalog["documentId"],
          revisionId: revisionId as QaCatalog["revisionId"],
          blocks: pages.flatMap((page) =>
            page.blocks.map((block) => ({
              page: page.page,
              blockId: block.blockId as QaCatalog["blocks"][number]["blockId"],
              text: block.text ?? block.latex ?? "",
            })),
          ),
          bibliographic: bibliographicOf(main, documentId),
        },
        facts: {
          text: pages
            .flatMap((page) =>
              page.blocks.map((block) => block.text ?? block.latex ?? ""),
            )
            .filter((text) => text.length > 0)
            .join("\n"),
          captions: pages.flatMap((page) =>
            page.blocks
              .filter(
                (block) =>
                  block.kind === "figure" ||
                  block.kind === "table" ||
                  block.kind === "caption" ||
                  block.kind === "formula_inline" ||
                  block.kind === "formula_display",
              )
              .map((block) => block.text ?? block.latex ?? ""),
          ),
          regions: [],
        },
      };
    },
  };
}

function bibliographicOf(
  main: LibraryMain,
  documentId: string,
): BibliographicRecord {
  const found = main.getBibliographicRecords({ documentIds: [documentId] });
  const record = found.ok ? found.value[0] : undefined;
  if (record !== undefined) {
    return record;
  }
  return {
    documentId: documentId as BibliographicRecord["documentId"],
    title: "",
    authors: [],
    year: null,
    doi: null,
    arxivId: null,
    arxivVersion: null,
  };
}
