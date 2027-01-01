export type CommandResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly code: string } };

export type AiCapability = "multimodal" | "translation";

export type AiServiceCapability = AiCapability | "term-extraction" | "qa";

export type ChatFormat =
  | "openai-chat"
  | "anthropic-messages"
  | "gemini-generate-content";

export type AiServiceStatus = {
  readonly multimodal: "configured" | "unconfigured";
  readonly translation: "configured" | "unconfigured";
  readonly termExtraction?: "configured" | "unconfigured";
  readonly qa?: "configured" | "unconfigured";
};

export type AiServiceDraft = {
  readonly capability: AiServiceCapability;
  readonly vendorId: string;
  readonly format: ChatFormat;
  readonly baseUrl: string;
  readonly modelId: string;
  readonly allowedHosts: readonly string[];
  readonly secret: string;
};

export type AiServiceBinding = {
  readonly capability: AiServiceCapability;
  readonly vendorId: string;
  readonly format: ChatFormat;
  readonly baseUrl: string;
  readonly modelId: string;
  readonly allowedHosts: readonly string[];
};

export type EgressSendKind =
  | "region_crop_and_candidates"
  | "rendered_page_image"
  | "text_to_translate"
  | "qa_context"
  | "text_layer_only";

export type EgressDestination = {
  readonly vendorId: string;
  readonly providerName: string;
  readonly capabilities: readonly {
    readonly id: string;
    readonly name: string;
    readonly sends: readonly EgressSendKind[];
    readonly status: "granted" | "prompt_disabled" | "refused";
  }[];
};

export type EgressConsentRequired = {
  readonly requestId: string;
  readonly vendorId: string;
  readonly providerName: string;
  readonly capabilities: readonly {
    readonly id: string;
    readonly name: string;
    readonly sends: readonly EgressSendKind[];
  }[];
  readonly isAddition: boolean;
};

export type DesktopSettingsOi = {
  getAiServiceStatus(
    input: Record<string, never>,
  ): Promise<CommandResult<AiServiceStatus>>;
  saveAiService(
    input: AiServiceDraft,
  ): Promise<CommandResult<AiServiceBinding>>;
  getEgressPromptEnabled(): Promise<
    CommandResult<{ readonly enabled: boolean }>
  >;
  setEgressPromptEnabled(input: {
    readonly enabled: boolean;
  }): Promise<CommandResult<{ readonly enabled: boolean }>>;
  listEgressDestinations(): Promise<
    CommandResult<readonly EgressDestination[]>
  >;
  withdrawEgressConsent(input: {
    readonly vendorId: string;
  }): Promise<CommandResult<{ readonly vendorId: string }>>;
  answerEgressConsent(input: {
    readonly requestId: string;
    readonly granted: boolean | null;
  }): Promise<CommandResult<{ readonly vendorId: string }>>;
  onEgressConsentRequired(
    listener: (payload: EgressConsentRequired) => void,
  ): () => void;
};

export function readSettingsOi(): DesktopSettingsOi | undefined {
  const host: { oi?: { readonly settings?: DesktopSettingsOi } } = window;
  return host.oi?.settings;
}

export function missingHandler<T>(): Promise<CommandResult<T>> {
  return Promise.resolve({ ok: false, error: { code: "handler_threw" } });
}
