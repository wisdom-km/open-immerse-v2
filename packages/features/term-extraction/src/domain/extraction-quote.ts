import type { TermExtractionQuote } from "@oi/contracts";

export type QuoteFacts = Readonly<{
  vendorId: string;
  model: string;
  pagesRemaining: number;
  textChars: number;
  estCost: number | "unknown";
  perPaperCap: number | null;
  monthRemaining: number | null;
}>;

const TOKENS_PER_CHAR = 0.4;

export function estimateExtractionQuote(
  facts: QuoteFacts,
): TermExtractionQuote {
  const estRequests = Math.max(0, facts.pagesRemaining);
  const estTokens = Math.max(0, Math.ceil(facts.textChars * TOKENS_PER_CHAR));
  return {
    vendorId: facts.vendorId,
    model: facts.model,
    sends: "text_layer_only",
    estRequests,
    estTokens,
    estCost: facts.estCost,
    perPaperCap: facts.perPaperCap,
    monthRemaining: facts.monthRemaining,
    wouldExceed: wouldExceedCaps(facts),
  };
}

export function wouldExceedCaps(
  facts: Pick<QuoteFacts, "estCost" | "perPaperCap" | "monthRemaining">,
): TermExtractionQuote["wouldExceed"] {
  if (facts.estCost === "unknown") {
    return null;
  }
  if (facts.perPaperCap !== null && facts.estCost > facts.perPaperCap) {
    return "per_paper";
  }
  if (facts.monthRemaining !== null && facts.estCost > facts.monthRemaining) {
    return "monthly";
  }
  return null;
}

export function quoteBlocksExtraction(quote: TermExtractionQuote): boolean {
  return quote.wouldExceed !== null;
}
