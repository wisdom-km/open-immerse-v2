import { describe } from "vitest";

import { listVendors } from "../src/registry/registry.js";
import { runRegistrySuites } from "../src/testing/run-chat-suites.js";
import { registryContractTargets } from "../src/testing/targets.js";

describe("registry auth and errors suites", () => {
  const targets = registryContractTargets();
  for (const vendor of listVendors()) {
    const target = targets.find(
      (item) => item.record.vendorId === vendor.vendorId,
    );
    if (target === undefined) {
      throw new Error(`missing contract target for ${vendor.vendorId}`);
    }
    describe(vendor.vendorId, () => {
      runRegistrySuites(target);
    });
  }
});
