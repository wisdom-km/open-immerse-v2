import type { WholePageRecognition } from "@oi/contracts";

import { ingestCancelled } from "../application/ports/ingest-cancel.js";
import { ingestPortFailure } from "../application/ports/ingest-port-failure.js";
import type { WholePageRecognizer } from "../application/ports/whole-page-recognizer.js";

export type FakeWholePageRecognizer = WholePageRecognizer & {
  readonly calls: { documentId: string; page: number }[];
  failPages: number[];
  afterRecognize: ((page: number) => void) | undefined;
};

export function createFakeWholePageRecognizer(): FakeWholePageRecognizer {
  const calls: { documentId: string; page: number }[] = [];
  const fake: FakeWholePageRecognizer = {
    calls,
    failPages: [],
    afterRecognize: undefined,
    recognize(input) {
      calls.push({
        documentId: input.documentId,
        page: input.pageImage.page,
      });
      fake.afterRecognize?.(input.pageImage.page);
      if (ingestCancelled(input.signal)) {
        return Promise.resolve({
          ok: false,
          error: ingestPortFailure("cancelled"),
        });
      }
      if (fake.failPages.includes(input.pageImage.page)) {
        return Promise.resolve({
          ok: false,
          error: ingestPortFailure("provider_failed"),
        });
      }
      return Promise.resolve({
        ok: true,
        value: recognition(input.pageImage.page),
      });
    },
  };
  return fake;
}

function recognition(page: number): WholePageRecognition {
  return {
    page,
    blocks: [
      {
        blockId: `b${String(page)}`,
        kind: "paragraph",
        text: `page-${String(page)}`,
        latex: null,
        bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
      },
    ],
  };
}
