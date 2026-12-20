import type { ProviderAuthorizer } from "@oi/contracts";
import type { Result } from "@oi/kernel";

export async function authorizeGoogleKey(
  authorizer: ProviderAuthorizer,
  req: Readonly<{ vendorId: string; host: string; slot: string }>,
): Promise<
  Result<
    Readonly<Record<string, string>>,
    "host_not_allowed" | "secret_missing"
  >
> {
  return authorizer.authorize(req);
}
