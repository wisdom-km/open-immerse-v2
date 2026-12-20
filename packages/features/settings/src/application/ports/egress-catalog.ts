import type { EgressConsentCapability } from "@oi/contracts";

export type EgressVendorView = Readonly<{
  vendorId: string;
  providerName: string;
  allowedHosts: readonly string[];
  capabilities: readonly EgressConsentCapability[];
}>;

export type EgressCatalog = {
  vendor(vendorId: string): EgressVendorView | undefined;
  vendors(): readonly EgressVendorView[];
};
