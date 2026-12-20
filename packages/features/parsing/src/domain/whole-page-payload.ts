export function wholePagePayloadValid(raw: unknown): boolean {
  return isRecord(raw) && Array.isArray(raw.blocks);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
