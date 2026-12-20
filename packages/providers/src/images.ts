import type { AssetId } from "@oi/contracts";

export type ChatImageSource = {
  read(assetId: AssetId): Promise<Uint8Array | null>;
};

export function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function dataUri(
  mediaType: "image/png" | "image/jpeg",
  bytes: Uint8Array,
): string {
  return `data:${mediaType};base64,${encodeBase64(bytes)}`;
}
