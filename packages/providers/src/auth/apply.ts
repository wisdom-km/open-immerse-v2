import type { ProviderAuthorizer } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { findVendor } from "../registry/registry.js";
import { authorizeBearer } from "./bearer.js";
import { mergeHeaders, type AuthScheme } from "./headers.js";
import { authorizeApiKey } from "./x-api-key.js";
import { authorizeGoogleKey } from "./x-goog-api-key.js";

export async function authorizeRequest(input: {
  authorizer: ProviderAuthorizer;
  vendorId: string;
  host: string;
  slot: string;
  format: string;
}): Promise<
  Result<Record<string, string>, "host_not_allowed" | "secret_missing">
> {
  const vendor = findVendor(input.vendorId);
  const scheme: AuthScheme =
    vendor?.auth.scheme ?? schemeForFormat(input.format);
  const authorized = await authorizeByScheme(scheme, input);
  if (!authorized.ok) {
    return authorized;
  }
  const extra = vendor?.extraHeaders ?? extraForFormat(input.format);
  return { ok: true, value: mergeHeaders(authorized.value, extra) };
}

function schemeForFormat(format: string): AuthScheme {
  if (format === "gemini-generate-content") {
    return "x-goog-api-key";
  }
  if (format === "anthropic-messages") {
    return "bearer";
  }
  return "bearer";
}

function extraForFormat(format: string): Readonly<Record<string, string>> {
  if (format === "anthropic-messages") {
    return { "anthropic-version": "2026-10-21" };
  }
  return {};
}

async function authorizeByScheme(
  scheme: AuthScheme,
  input: {
    authorizer: ProviderAuthorizer;
    vendorId: string;
    host: string;
    slot: string;
  },
): Promise<
  Result<
    Readonly<Record<string, string>>,
    "host_not_allowed" | "secret_missing"
  >
> {
  const req = {
    vendorId: input.vendorId,
    host: input.host,
    slot: input.slot,
  };
  if (scheme === "x-api-key") {
    return authorizeApiKey(input.authorizer, req);
  }
  if (scheme === "x-goog-api-key") {
    return authorizeGoogleKey(input.authorizer, req);
  }
  return authorizeBearer(input.authorizer, req);
}
