import type { LlmMultimodalProviderDeps } from "@oi/feature-parsing";
import type { LlmTranslationProviderDeps } from "@oi/feature-translation/adapters";

const DEFAULT_TIMEOUT_MS = 30_000;

export type ProviderChatDeps = NonNullable<LlmTranslationProviderDeps["chat"]>;
export type ProviderChatTransport = LlmMultimodalProviderDeps["transport"];
export type ProviderBudget = LlmMultimodalProviderDeps["budget"];
export type ProviderFetch = NonNullable<ProviderChatDeps["fetch"]>;
export type ChatImageSource = ProviderChatDeps["images"];
export type ChatApiFormat = ProviderChatDeps["record"]["format"];
export type ModelCapabilities = ProviderChatDeps["record"]["capabilities"];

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
  chat: ProviderChatDeps;
  transport: ProviderChatTransport;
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
  egress: ProviderChatDeps["egress"];
  budget: ProviderBudget;
  images: ChatImageSource;
  capability: string;
  createTransport: (chat: ProviderChatDeps) => ProviderChatTransport;
  timeoutMs?: number;
  fetch?: ProviderFetch;
}>;

export type PageImageBytes = Readonly<{
  page: number;
  bytes: Uint8Array;
}>;

export type MemoryPageImages = ChatImageSource & {
  put(
    image: PageImageBytes,
  ): ReturnType<LlmMultimodalProviderDeps["images"]["put"]>;
  drop(assetId: string): void;
  clear(): void;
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
  const chat = chatFromBinding(input, binding);
  return {
    status: "ready",
    chat,
    transport: input.createTransport(chat),
    vendorId: binding.vendorId,
    modelId: binding.modelId,
    capability: input.capability,
  };
}

export function createProviderAuthorizer(input: {
  readonly allowedHosts: readonly string[];
  readonly format: ChatApiFormat;
  readonly readSecret: (slot: string) => string | undefined;
}): ProviderChatDeps["authorizer"] {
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
      const id = `page-${String(image.page)}-${String(state.n)}` as ReturnType<
        LlmMultimodalProviderDeps["images"]["put"]
      >;
      images.set(id, image.bytes);
      return id;
    },
    read(assetId) {
      return Promise.resolve(images.get(assetId) ?? null);
    },
    drop(assetId) {
      images.delete(assetId);
    },
    clear() {
      images.clear();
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

function chatFromBinding(
  input: ResolveProviderTransportInput,
  binding: StoredProviderBinding,
): ProviderChatDeps {
  return {
    record: {
      vendorId: binding.vendorId,
      format: binding.format,
      baseUrl: binding.baseUrl,
      allowedHosts: [...binding.allowedHosts],
      modelId: binding.modelId,
      capabilities: binding.capabilities,
      credentialSlot: binding.credentialSlot,
    },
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
  };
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
