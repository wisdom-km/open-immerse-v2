import type { DocTerm } from "@oi/contracts";

export type TermSortKey = "frequency" | "first" | "alpha";

export function sortDocTerms(
  terms: readonly DocTerm[],
  key: TermSortKey,
): DocTerm[] {
  const copy = [...terms];
  if (key === "frequency") {
    copy.sort((left, right) => {
      if (left.occurrences !== right.occurrences) {
        return right.occurrences - left.occurrences;
      }
      return left.surface.localeCompare(right.surface);
    });
    return copy;
  }
  if (key === "first") {
    copy.sort((left, right) => {
      if (left.firstOccurrence.page !== right.firstOccurrence.page) {
        return left.firstOccurrence.page - right.firstOccurrence.page;
      }
      return left.surface.localeCompare(right.surface);
    });
    return copy;
  }
  copy.sort((left, right) => left.surface.localeCompare(right.surface));
  return copy;
}
