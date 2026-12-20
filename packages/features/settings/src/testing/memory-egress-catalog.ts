import type { EgressConsentCapability } from "@oi/contracts";

import type {
  EgressCatalog,
  EgressVendorView,
} from "../application/ports/egress-catalog.js";
import { capabilitySendProfile } from "../domain/capability-sends.js";

export function createMemoryEgressCatalog(
  initial: readonly EgressVendorView[] = [],
): EgressCatalog & {
  setVendor(view: EgressVendorView): void;
} {
  const vendors = new Map<string, EgressVendorView>(
    initial.map((item) => [item.vendorId, item]),
  );
  return {
    vendor(vendorId) {
      return vendors.get(vendorId);
    },
    vendors() {
      return [...vendors.values()];
    },
    setVendor(view) {
      vendors.set(view.vendorId, view);
    },
  };
}

export function vendorView(
  vendorId: string,
  capabilities: readonly string[],
  allowedHosts: readonly string[] = ["api.example.test"],
): EgressVendorView {
  const listed: EgressConsentCapability[] = [];
  for (const capability of capabilities) {
    const profile = capabilitySendProfile(capability);
    if (profile !== undefined) {
      listed.push(profile);
    }
  }
  return {
    vendorId,
    providerName: vendorId,
    allowedHosts,
    capabilities: listed,
  };
}
