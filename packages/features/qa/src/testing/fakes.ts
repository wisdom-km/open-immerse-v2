import type {
  EgressCheck,
  EgressDecision,
  QaStreamSnapshot,
} from "@oi/contracts";

import type { QaClock } from "../application/ports/qa-clock.js";
import type {
  QaConfigSource,
  QaProviderConfig,
} from "../application/ports/qa-config.js";
import type {
  QaDocumentBundle,
  QaDocumentSource,
} from "../application/ports/qa-document.js";
import type { QaEventPublisher } from "../application/ports/qa-events.js";
import type { QaIds } from "../application/ports/qa-ids.js";

export const DOCUMENT_ID = "ab".repeat(32);
export const REVISION_ID = "rev-1";

export function createFixedClock(iso = "2027-01-02T00:00:00.000Z"): QaClock {
  return { nowIso: () => iso };
}

export function createFixedConfig(
  config: QaProviderConfig | undefined = {
    vendorId: "openai",
    model: "gpt-4.1",
    host: "api.openai.com",
    vision: false,
  },
): QaConfigSource {
  return { current: () => config };
}

export function createMemoryDocuments(
  bundle: QaDocumentBundle,
): QaDocumentSource {
  return {
    load(documentId) {
      return documentId === bundle.catalog.documentId ? bundle : undefined;
    },
  };
}

export function sampleBundle(
  overrides?: Partial<QaDocumentBundle["facts"]>,
): QaDocumentBundle {
  return {
    catalog: {
      documentId: DOCUMENT_ID as QaDocumentBundle["catalog"]["documentId"],
      revisionId: REVISION_ID as QaDocumentBundle["catalog"]["revisionId"],
      blocks: [
        { page: 1, blockId: "b1" as never, text: "Attention is all you need." },
        {
          page: 2,
          blockId: "b2" as never,
          text: "The transformer uses attention.",
        },
      ],
      bibliographic: {
        documentId: DOCUMENT_ID as QaDocumentBundle["catalog"]["documentId"],
        title: "Attention",
        authors: ["A. Author"],
        year: 2017,
        doi: null,
        arxivId: "1706.03762",
        arxivVersion: "v1",
      },
    },
    facts: {
      text: "Attention is all you need.",
      captions: ["图 1 结构"],
      regions: [
        {
          assetId: "asset-1" as never,
          page: 1,
          blockId: "fig-1" as never,
          caption: "图 1 结构",
          kind: "figure",
        },
      ],
      ...overrides,
    },
  };
}

export function createFakeEgress(
  decision: EgressDecision = "allow",
): EgressCheck & { calls: number } {
  const state = { calls: 0 };
  return {
    get calls() {
      return state.calls;
    },
    check() {
      state.calls += 1;
      return Promise.resolve(decision);
    },
  };
}

export function createRecordingEvents(): QaEventPublisher & {
  payloads: QaStreamSnapshot[];
} {
  const payloads: QaStreamSnapshot[] = [];
  return {
    payloads,
    publish(snapshot) {
      payloads.push(snapshot);
    },
  };
}

export function createSequentialIds(): QaIds {
  const state = { n: 0 };
  const next = (kind: string) => {
    state.n += 1;
    return `${kind}-${String(state.n)}`;
  };
  return {
    nextSessionId: () => next("session"),
    nextMessageId: () => next("message"),
    nextJobId: () => next("job"),
  };
}
