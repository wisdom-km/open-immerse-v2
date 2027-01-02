import type { AdoptedPagesSource } from "@oi/feature-notes";
import type { AppStorage } from "@oi/platform-node";

import { createAdoptedPageStore } from "./adopted-page-store.js";

export function createNotesPages(
  storage: AppStorage | null,
): AdoptedPagesSource {
  if (storage === null) {
    return emptyPages();
  }
  const store = createAdoptedPageStore(storage);
  return {
    listBlocks(documentId: string) {
      const listed = store.listAdoptedPages(documentId);
      if (!listed.ok) {
        return { ok: false, error: { code: "rejected" } };
      }
      return {
        ok: true,
        value: listed.value.flatMap((page) =>
          page.blocks.map((block) => ({
            page: page.page,
            revisionId: page.revisionId,
            blockId: block.blockId,
            text: block.text ?? block.latex ?? "",
            bbox: block.alignedBBox ?? block.bbox,
          })),
        ),
      };
    },
  };
}

function emptyPages(): AdoptedPagesSource {
  return {
    listBlocks() {
      return { ok: true, value: [] };
    },
  };
}
