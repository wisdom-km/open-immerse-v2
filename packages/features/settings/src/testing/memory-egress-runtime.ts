import type { EgressConsentRequired } from "@oi/contracts";

import {
  createSettingsEgress,
  type SettingsEgress,
} from "../application/settings-egress.js";
import {
  createMemoryEgressCatalog,
  vendorView,
} from "./memory-egress-catalog.js";
import { createMemoryEgressStore } from "./memory-egress-store.js";

export function createMemoryEgressRuntime(options?: {
  readonly vendorId?: string;
  readonly capabilities?: readonly string[];
  readonly allowedHosts?: readonly string[];
}): {
  readonly egress: SettingsEgress;
  readonly events: EgressConsentRequired[];
  readonly store: ReturnType<typeof createMemoryEgressStore>;
  readonly catalog: ReturnType<typeof createMemoryEgressCatalog>;
} {
  const vendorId = options?.vendorId ?? "vendor-a";
  const store = createMemoryEgressStore();
  const catalog = createMemoryEgressCatalog([
    vendorView(
      vendorId,
      options?.capabilities ?? ["multimodal", "translation"],
      options?.allowedHosts ?? ["api.example.test"],
    ),
  ]);
  const events: EgressConsentRequired[] = [];
  let nextId = 0;
  const egress = createSettingsEgress({
    store,
    catalog,
    events: {
      consentRequired(payload) {
        events.push(payload);
      },
    },
    ids: {
      next() {
        nextId += 1;
        return `req-${String(nextId)}`;
      },
    },
    clock: {
      nowIso() {
        return "2026-12-20T00:00:00.000Z";
      },
    },
  });
  return { egress, events, store, catalog };
}
