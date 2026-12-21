export type TermExtractionConfig = Readonly<{
  vendorId: string;
  model: string;
  host: string;
}>;

export interface TermConfigSource {
  current(): TermExtractionConfig | undefined;
}
