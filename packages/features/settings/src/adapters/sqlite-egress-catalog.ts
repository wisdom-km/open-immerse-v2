import type { AiServiceStore } from "../application/ports/ai-service-store.js";
import type {
  EgressCatalog,
  EgressVendorView,
} from "../application/ports/egress-catalog.js";
import type { AiServiceMetadata } from "../domain/ai-service-record.js";
import { capabilitySendProfile } from "../domain/capability-sends.js";

export function createSqliteEgressCatalog(
  store: AiServiceStore,
): EgressCatalog {
  return {
    vendor(vendorId) {
      return vendorsOf(store).find((item) => item.vendorId === vendorId);
    },
    vendors() {
      return vendorsOf(store);
    },
  };
}

function vendorsOf(store: AiServiceStore): readonly EgressVendorView[] {
  const listed = store.listMetadata();
  if (!listed.ok) {
    return [];
  }
  const grouped = new Map<string, AiServiceMetadata[]>();
  for (const row of listed.value) {
    const current = grouped.get(row.vendorId) ?? [];
    current.push(row);
    grouped.set(row.vendorId, current);
  }
  return [...grouped.entries()].map(([vendorId, rows]) =>
    viewOf(vendorId, rows),
  );
}

function viewOf(
  vendorId: string,
  rows: readonly AiServiceMetadata[],
): EgressVendorView {
  const capabilities: EgressVendorView["capabilities"][number][] = [];
  const hosts = new Set<string>();
  for (const row of rows) {
    const profile = capabilitySendProfile(row.capability);
    if (profile !== undefined) {
      capabilities.push(profile);
    }
    for (const host of row.allowedHosts) {
      hosts.add(host);
    }
  }
  return {
    vendorId,
    providerName: vendorId,
    allowedHosts: [...hosts],
    capabilities,
  };
}
