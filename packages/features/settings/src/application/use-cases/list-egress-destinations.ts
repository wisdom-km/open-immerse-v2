import type { EgressDestination } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { destinationBadge } from "../../domain/egress-consent.js";
import type { EgressCatalog } from "../ports/egress-catalog.js";
import type { EgressStore } from "../ports/egress-store.js";

export type ListEgressDestinations = () => Result<
  readonly EgressDestination[],
  never
>;

export function createListEgressDestinations(deps: {
  readonly store: EgressStore;
  readonly catalog: EgressCatalog;
}): ListEgressDestinations {
  return () => listDestinations(deps);
}

function listDestinations(deps: {
  readonly store: EgressStore;
  readonly catalog: EgressCatalog;
}): Result<readonly EgressDestination[], never> {
  const prompt = deps.store.promptEnabled();
  const records = deps.store.listConsents();
  if (!prompt.ok || !records.ok) {
    return { ok: true, value: [] };
  }
  const destinations: EgressDestination[] = [];
  for (const vendor of deps.catalog.vendors()) {
    const capabilities = vendor.capabilities.flatMap((capability) => {
      const record = records.value.find(
        (row) =>
          row.vendorId === vendor.vendorId && row.capability === capability.id,
      );
      if (record === undefined) {
        return [];
      }
      return [
        {
          id: capability.id,
          name: capability.name,
          sends: [...capability.sends],
          status: destinationBadge(prompt.value, record.decision),
        },
      ];
    });
    if (capabilities.length > 0) {
      destinations.push({
        vendorId: vendor.vendorId,
        providerName: vendor.providerName,
        capabilities,
      });
    }
  }
  return { ok: true, value: destinations };
}
