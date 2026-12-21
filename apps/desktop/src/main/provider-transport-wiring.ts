import {
  createChatTransport,
  type ChatImageSource,
  type ChatTransport,
  type ChatTransportDeps,
} from "@oi/providers";

export { createBudgetGate } from "@oi/feature-budget";

type BudgetGate = ChatTransportDeps["budget"];
type ChatApiFormat = ChatTransportDeps["record"]["format"];
type EgressCheck = ChatTransportDeps["egress"];
type ModelCapabilities = ChatTransportDeps["record"]["capabilities"];
type ProviderAuthorizer = ChatTransportDeps["authorizer"];
type ProviderRegistryRecord = ChatTransportDeps["record"];
type AssetId = Parameters<ChatImageSource["read"]>[0];

const DEFAULT_TIMEOUT_MS = 30_000;

export type ProviderFetch = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
    signal: AbortSignal;
    redirect: "error";
  },
) => Promise<Response>;

export type StoredProviderBinding = Readonly<{
  vendorId: string;
  format: ChatApiFormat;
  baseUrl: string;
  modelId: string;
  allowedHosts: readonly string[];
  credentialSlot: string;
  capabilities: ModelCapabilities;
}>;

export type ProviderTransportReady = Readonly<{
  status: "ready";
  transport: ChatTransport;
  record: ProviderRegistryRecord;
  vendorId: string;
  modelId: string;
  capability: string;
}>;

export type ProviderTransportResolution =
  | Readonly<{ status: "unconfigured" }>
  | ProviderTransportReady;

export type ResolveProviderTransportInput = Readonly<{
  binding: StoredProviderBinding | null;
  readSecret: (slot: string) => string | undefined;
  egress: EgressCheck;
  budget: BudgetGate;
  images: ChatImageSource;
  capability: string;
  timeoutMs?: number;
  fetch?: ProviderFetch;
}>;

export type PageImageBytes = Readonly<{
  page: number;
  bytes: Uint8Array;
}>;

export type MemoryPageImages = ChatImageSource & {
  put(image: PageImageBytes): AssetId;
};

/** 无配置时诚实返回 unconfigured，不创建可出网的 transport。 */
export function resolveProviderTransport(
  input: ResolveProviderTransportInput,
): ProviderTransportResolution {
  const binding = input.binding;
  if (binding === null || !bindingReady(binding)) {
    return { status: "unconfigured" };
  }
  const secret = input.readSecret(binding.credentialSlot);
  if (secret === undefined || secret.length === 0) {
    return { status: "unconfigured" };
  }
  const record = recordFromBinding(binding);
  return {
    status: "ready",
    transport: createChatTransport({
      record,
      authorizer: createProviderAuthorizer({
        allowedHosts: binding.allowedHosts,
        format: binding.format,
        readSecret: input.readSecret,
      }),
      egress: input.egress,
      budget: input.budget,
      images: input.images,
      timeoutMs: input.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      capability: input.capability,
      ...(input.fetch === undefined ? {} : { fetch: input.fetch }),
    }),
    record,
    vendorId: binding.vendorId,
    modelId: binding.modelId,
    capability: input.capability,
  };
}

export function createProviderAuthorizer(input: {
  readonly allowedHosts: readonly string[];
  readonly format: ChatApiFormat;
  readonly readSecret: (slot: string) => string | undefined;
}): ProviderAuthorizer {
  return {
    authorize(req) {
      if (!input.allowedHosts.includes(req.host)) {
        return Promise.resolve({ ok: false, error: "host_not_allowed" });
      }
      const secret = input.readSecret(req.slot);
      if (secret === undefined || secret.length === 0) {
        return Promise.resolve({ ok: false, error: "secret_missing" });
      }
      return Promise.resolve({
        ok: true,
        value: authHeaders(input.format, secret),
      });
    },
  };
}

export function createMemoryPageImages(): MemoryPageImages {
  const images = new Map<string, Uint8Array>();
  const state = { n: 0 };
  return {
    put(image) {
      state.n += 1;
      const id = `page-${String(image.page)}-${String(state.n)}` as AssetId;
      images.set(id, image.bytes);
      return id;
    },
    read(assetId) {
      return Promise.resolve(images.get(assetId) ?? null);
    },
  };
}

export function emptyChatImages(): ChatImageSource {
  return {
    read() {
      return Promise.resolve(null);
    },
  };
}

export function asAbortSignal(
  signal: { readonly aborted: boolean } | undefined,
): AbortSignal | undefined {
  if (signal === undefined) {
    return undefined;
  }
  if (isAbortSignal(signal)) {
    return signal;
  }
  const controller = new AbortController();
  if (signal.aborted) {
    controller.abort();
  }
  return controller.signal;
}

function bindingReady(binding: StoredProviderBinding): boolean {
  return (
    filled(binding.vendorId) &&
    filled(binding.baseUrl) &&
    filled(binding.modelId) &&
    filled(binding.credentialSlot) &&
    binding.allowedHosts.length > 0 &&
    binding.allowedHosts.every(filled)
  );
}

function recordFromBinding(
  binding: StoredProviderBinding,
): ProviderRegistryRecord {
  return {
    vendorId: binding.vendorId,
    format: binding.format,
    baseUrl: binding.baseUrl,
    allowedHosts: [...binding.allowedHosts],
    modelId: binding.modelId,
    capabilities: binding.capabilities,
    credentialSlot: binding.credentialSlot,
  };
}

function authHeaders(
  format: ChatApiFormat,
  secret: string,
): Readonly<Record<string, string>> {
  if (format === "gemini-generate-content") {
    return { "x-goog-api-key": secret };
  }
  return { authorization: `Bearer ${secret}` };
}

function isAbortSignal(signal: {
  readonly aborted: boolean;
}): signal is AbortSignal {
  return "addEventListener" in signal;
}

function filled(value: string): boolean {
  return value.length > 0;
}
