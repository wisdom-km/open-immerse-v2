export type QaProviderConfig = Readonly<{
  vendorId: string;
  model: string;
  host: string;
  vision: boolean | undefined;
}>;

export interface QaConfigSource {
  current(): QaProviderConfig | undefined;
}
