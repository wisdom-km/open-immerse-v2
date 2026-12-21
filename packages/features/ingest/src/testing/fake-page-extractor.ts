import type { PageTextLayerExtract } from "@oi/contracts";

import type {
  ExtractedPage,
  PageExtractor,
} from "../application/ports/page-extractor.js";
import { ingestCancelled } from "../application/ports/ingest-cancel.js";
import { ingestPortFailure } from "../application/ports/ingest-port-failure.js";

export type FakePageExtractor = PageExtractor & {
  readonly calls: { documentId: string; page: number }[];
};

export function createFakePageExtractor(options?: {
  readonly textLayer?: PageTextLayerExtract["textLayer"];
  readonly failPages?: readonly number[];
}): FakePageExtractor {
  const calls: { documentId: string; page: number }[] = [];
  return {
    calls,
    extract(input) {
      calls.push({ documentId: input.documentId, page: input.page });
      if (ingestCancelled(input.signal)) {
        return Promise.resolve({
          ok: false,
          error: ingestPortFailure("cancelled"),
        });
      }
      if (options?.failPages?.includes(input.page) === true) {
        return Promise.resolve({
          ok: false,
          error: ingestPortFailure("provider_failed"),
        });
      }
      return Promise.resolve({ ok: true, value: extracted(input, options) });
    },
  };
}

function extracted(
  input: { documentId: string; page: number },
  options?: { readonly textLayer?: PageTextLayerExtract["textLayer"] },
): ExtractedPage {
  const textLayer = options?.textLayer ?? "trusted";
  return {
    page: input.page,
    image: {
      page: input.page,
      mimeType: "image/png",
      bytes: Uint8Array.from([input.page]),
    },
    textLayer: {
      page: input.page,
      textLayer,
      glyphs:
        textLayer === "none"
          ? []
          : [
              {
                text: `page-${String(input.page)}`,
                bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
              },
            ],
    },
  };
}
