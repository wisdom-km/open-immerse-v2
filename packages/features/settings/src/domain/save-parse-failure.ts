export type SaveParseCode = "save_failed" | "secret_unavailable";

export type SaveParseFailure = {
  readonly code: SaveParseCode;
};

export function saveParseFailure(code: SaveParseCode): SaveParseFailure {
  return { code };
}
