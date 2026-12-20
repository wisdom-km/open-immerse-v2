import type {
  ChatApiFormat,
  ProviderFailure,
  ProviderRegistryRecord,
} from "@oi/contracts";

export type ContractErrorCase = Readonly<{
  status: number;
  body: unknown;
  headers?: Readonly<Record<string, string>>;
  kind: ProviderFailure["kind"];
  vendorCode?: string;
}>;

export type ChatContractTarget = Readonly<{
  name: string;
  format: ChatApiFormat;
  record: ProviderRegistryRecord;
  authHeaders: Readonly<Record<string, string>>;
  successJson: unknown;
  successTokens: number;
  streamSse: string;
  streamDeltas: readonly string[];
  streamTokens: number | "unknown";
  visionNeedle: string;
  errors: readonly ContractErrorCase[];
}>;
