export type PageImageMime = "image/png" | "image/jpeg";

export type PageImage = Readonly<{
  page: number;
  mimeType: PageImageMime;
  bytes: Uint8Array;
}>;

export function pageImageValid(image: PageImage): boolean {
  if (!Number.isInteger(image.page) || image.page < 1) {
    return false;
  }
  return image.bytes.byteLength > 0;
}
