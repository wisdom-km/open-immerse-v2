import type { AppStorage } from "@oi/platform-node";
import type {
  TextLayerDocument,
  TextLayerPage,
  TextLayerSource,
} from "@oi/feature-term-extraction";

import { createAdoptedPageAdopter } from "./adopted-page-adopter.js";
import { pagesFromLocalPdf } from "./terms-pdf-text.js";

export function createDesktopTextLayerSource(
  storage: AppStorage,
): TextLayerSource {
  const adopter = createAdoptedPageAdopter(storage);
  return {
    read(documentId) {
      return readLayer(storage, adopter, documentId);
    },
  };
}

async function readLayer(
  storage: AppStorage,
  adopter: ReturnType<typeof createAdoptedPageAdopter>,
  documentId: string,
): Promise<TextLayerDocument | undefined> {
  if (!libraryHas(storage, documentId)) {
    return undefined;
  }
  const adopted = pagesFromAdopted(adopter, documentId);
  if (adopted.length > 0) {
    return { documentId, pages: adopted };
  }
  const facts = pagesFromFacts(storage, documentId);
  if (facts.length > 0) {
    return { documentId, pages: facts };
  }
  return { documentId, pages: await pagesFromLocalPdf(storage, documentId) };
}

function libraryHas(storage: AppStorage, documentId: string): boolean {
  try {
    return (
      storage.query("SELECT id FROM lib_entries WHERE id = ?", [documentId]) !==
      undefined
    );
  } catch {
    return false;
  }
}

function pagesFromAdopted(
  adopter: ReturnType<typeof createAdoptedPageAdopter>,
  documentId: string,
): TextLayerPage[] {
  const listed = adopter.listAdopted(documentId);
  if (!listed.ok) {
    return [];
  }
  const pages: TextLayerPage[] = [];
  for (const page of listed.value) {
    const text = page.blocks
      .map((block) => block.text ?? "")
      .filter((item) => item.length > 0)
      .join("\n");
    if (text.length === 0) {
      continue;
    }
    const blockId = page.blocks[0]?.blockId ?? `p${String(page.page)}`;
    pages.push({
      page: page.page,
      blockId,
      sourceBlockId: blockId,
      text,
    });
  }
  return pages;
}

function pagesFromFacts(
  storage: AppStorage,
  documentId: string,
): TextLayerPage[] {
  try {
    const rows = storage.queryAll(
      "SELECT page, text_layer_json FROM ing_page_facts WHERE document_id = ? ORDER BY page ASC",
      [documentId],
    );
    const pages: TextLayerPage[] = [];
    for (const row of rows) {
      const page = typeof row.page === "number" ? row.page : undefined;
      const text = glyphsText(row.text_layer_json);
      if (page === undefined || text.length === 0) {
        continue;
      }
      const blockId = `p${String(page)}`;
      pages.push({ page, blockId, sourceBlockId: blockId, text });
    }
    return pages;
  } catch {
    return [];
  }
}

function glyphsText(raw: unknown): string {
  if (typeof raw !== "string" || raw.length === 0) {
    return "";
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.glyphs)) {
      return "";
    }
    return parsed.glyphs
      .map((glyph) =>
        isRecord(glyph) && typeof glyph.text === "string" ? glyph.text : "",
      )
      .join("");
  } catch {
    return "";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
