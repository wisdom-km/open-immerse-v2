const CITATION_BODY = /^\d+(?:\s*,\s*\d+)*$|^\d+\s*[-–]\s*\d+$/;
const VALUE_INTRODUCER = /[=<>≤≥≠≈∈+\-−*/^(:,]/;

export function citationEndAt(text: string, openIndex: number): number | null {
  if (text.charAt(openIndex) !== "[") {
    return null;
  }
  const closeIndex = text.indexOf("]", openIndex + 1);
  if (closeIndex < 0) {
    return null;
  }
  const body = text.slice(openIndex + 1, closeIndex).trim();
  if (!CITATION_BODY.test(body)) {
    return null;
  }
  if (!isCitationContext(text, openIndex)) {
    return null;
  }
  return closeIndex + 1;
}

function isCitationContext(text: string, openIndex: number): boolean {
  if (openIndex === 0) {
    return false;
  }
  const previous = text.charAt(openIndex - 1);
  if (!/\s/.test(previous)) {
    return false;
  }
  let cursor = openIndex - 1;
  while (cursor >= 0 && /\s/.test(text.charAt(cursor))) {
    cursor -= 1;
  }
  if (cursor < 0) {
    return false;
  }
  const token = text.charAt(cursor);
  if (VALUE_INTRODUCER.test(token)) {
    return false;
  }
  return /[A-Za-z0-9)\]\u0370-\u03FF]/.test(token);
}
