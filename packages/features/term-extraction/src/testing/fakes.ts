import type { EgressCheck, EgressDecision } from "@oi/contracts";

import type {
  QuoteLimits,
  QuoteLimitsSource,
} from "../application/ports/quote-limits.js";
import type { TermClock } from "../application/ports/term-clock.js";
import type {
  TermConfigSource,
  TermExtractionConfig,
} from "../application/ports/term-config.js";
import type { TermEgressConsent } from "../application/ports/term-egress-consent.js";
import type { TermJobIds } from "../application/ports/job-ids.js";
import type { TermsEventPublisher } from "../application/ports/terms-events.js";
import type {
  TextLayerDocument,
  TextLayerSource,
} from "../application/ports/text-layer-source.js";

export function createFixedClock(iso = "2026-12-21T00:00:00.000Z"): TermClock {
  return { nowIso: () => iso };
}

export function createFixedConfig(
  config: TermExtractionConfig | undefined = {
    vendorId: "openai",
    model: "gpt-4.1",
    host: "api.openai.com",
  },
): TermConfigSource {
  return { current: () => config };
}

export function createMemoryTextLayer(
  documents: readonly TextLayerDocument[],
): TextLayerSource {
  const byId = new Map(
    documents.map((document) => [document.documentId, document]),
  );
  return {
    read(documentId) {
      return Promise.resolve(byId.get(documentId));
    },
  };
}

export function createFixedQuotes(
  limits: QuoteLimits = {
    estCost: "unknown",
    perPaperCap: null,
    monthRemaining: null,
  },
): QuoteLimitsSource {
  return {
    current() {
      return Promise.resolve(limits);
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

export function createRecordingConsent(): TermEgressConsent & {
  records: Array<{ vendorId: string; decision: string }>;
} {
  const records: Array<{ vendorId: string; decision: string }> = [];
  return {
    records,
    record(input) {
      records.push(input);
      return Promise.resolve();
    },
  };
}

export function createRecordingEvents(): TermsEventPublisher & {
  payloads: unknown[];
} {
  const payloads: unknown[] = [];
  return {
    payloads,
    publish(payload) {
      payloads.push(payload);
    },
  };
}

export function createSequentialJobIds(): TermJobIds {
  const state = { n: 0 };
  return {
    next(documentId) {
      state.n += 1;
      return `job-${documentId.slice(0, 8)}-${String(state.n)}`;
    },
  };
}
