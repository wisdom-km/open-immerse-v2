import type { EgressDestination } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import {
  destinationBadge,
  type ConsentRecord,
} from "../../domain/egress-consent.js";
import { hostAllowed } from "../../domain/egress-destination.js";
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
      const record = destinationRecord(
        records.value,
        vendor.vendorId,
        capability.id,
        vendor.allowedHosts,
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

function destinationRecord(
  records: readonly ConsentRecord[],
  vendorId: string,
  capability: string,
  allowedHosts: readonly string[],
): ConsentRecord | undefined {
  const matched = records.filter(
    (row) => row.vendorId === vendorId && row.capability === capability,
  );
  return (
    matched.find((row) => hostAllowed(row.host, allowedHosts)) ?? matched[0]
  );
}
