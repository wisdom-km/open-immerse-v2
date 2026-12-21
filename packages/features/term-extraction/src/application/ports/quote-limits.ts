export type QuoteLimits = Readonly<{
  estCost: number | "unknown";
  perPaperCap: number | null;
  monthRemaining: number | null;
}>;

export interface QuoteLimitsSource {
  current(documentId: string, vendorId: string): Promise<QuoteLimits>;
}
