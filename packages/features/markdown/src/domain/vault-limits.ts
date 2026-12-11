export type SizedText = {
  readonly text: string;
  readonly truncated: boolean;
};

/**
 * 按 UTF-8 字节截断。上限由调用方传入，这里不写待定标的默认值。
 */
export function takeWithinBytes(text: string, maxBytes: number): SizedText {
  const limit = finiteBytes(maxBytes);
  let used = 0;
  let index = 0;
  for (const char of text) {
    const next = used + utf8Bytes(char);
    if (next > limit) {
      return { text: text.slice(0, index), truncated: text.length > 0 };
    }
    used = next;
    index += char.length;
  }
  return { text, truncated: false };
}

export function utf8ByteLength(text: string): number {
  let total = 0;
  for (const char of text) {
    total += utf8Bytes(char);
  }
  return total;
}

function finiteBytes(maxBytes: number): number {
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    return 0;
  }
  return maxBytes;
}

function utf8Bytes(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  if (code <= 0x7f) {
    return 1;
  }
  if (code <= 0x7ff) {
    return 2;
  }
  if (code <= 0xffff) {
    return 3;
  }
  return 4;
}
