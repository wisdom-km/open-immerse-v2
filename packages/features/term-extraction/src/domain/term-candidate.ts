import type { TermDomain } from "@oi/contracts";

export type TermCandidate = Readonly<{
  surface: string;
  variants: readonly string[];
  translation: string | null;
  keepOriginal: boolean;
  page: number;
  blockId: string;
  sourceBlockId: string;
  definitionText: string | null;
  domain: TermDomain | null;
}>;
