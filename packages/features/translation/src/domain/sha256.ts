const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
] as const;

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

function utf8Bytes(text: string): number[] {
  const bytes: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code <= 0x7f) {
      bytes.push(code);
    } else if (code <= 0x7ff) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code <= 0xffff) {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return bytes;
}

function padded(bytes: readonly number[]): number[] {
  const bitLen = bytes.length * 8;
  const withPad = [...bytes, 0x80];
  while (withPad.length % 64 !== 56) {
    withPad.push(0);
  }
  for (let shift = 56; shift >= 0; shift -= 8) {
    withPad.push((bitLen / 2 ** shift) & 0xff);
  }
  return withPad;
}

function wordAt(block: readonly number[], index: number): number {
  const offset = index * 4;
  return (
    ((block[offset] ?? 0) << 24) |
    ((block[offset + 1] ?? 0) << 16) |
    ((block[offset + 2] ?? 0) << 8) |
    (block[offset + 3] ?? 0)
  );
}

function schedule(block: readonly number[]): number[] {
  const words = Array.from({ length: 64 }, () => 0);
  for (let i = 0; i < 16; i += 1) {
    words[i] = wordAt(block, i);
  }
  for (let i = 16; i < 64; i += 1) {
    const w15 = words[i - 15] ?? 0;
    const w2 = words[i - 2] ?? 0;
    const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
    const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
    words[i] = ((words[i - 16] ?? 0) + s0 + (words[i - 7] ?? 0) + s1) | 0;
  }
  return words;
}

function compress(state: number[], block: readonly number[]): void {
  const words = schedule(block);
  const working = [...state];
  for (let i = 0; i < 64; i += 1) {
    const a = working[0] ?? 0;
    const b = working[1] ?? 0;
    const c = working[2] ?? 0;
    const d = working[3] ?? 0;
    const e = working[4] ?? 0;
    const f = working[5] ?? 0;
    const g = working[6] ?? 0;
    const h = working[7] ?? 0;
    const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
    const ch = (e & f) ^ (~e & g);
    const temp1 = (h + s1 + ch + (K[i] ?? 0) + (words[i] ?? 0)) | 0;
    const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
    const maj = (a & b) ^ (a & c) ^ (b & c);
    const temp2 = (s0 + maj) | 0;
    working[7] = g;
    working[6] = f;
    working[5] = e;
    working[4] = (d + temp1) | 0;
    working[3] = c;
    working[2] = b;
    working[1] = a;
    working[0] = (temp1 + temp2) | 0;
  }
  for (let i = 0; i < 8; i += 1) {
    state[i] = ((state[i] ?? 0) + (working[i] ?? 0)) | 0;
  }
}

function hexWord(value: number): string {
  return (value >>> 0).toString(16).padStart(8, "0");
}

/** 对 UTF-8 文本做 SHA-256，输出 64 位小写十六进制。 */
export function sha256Hex(text: string): string {
  const bytes = padded(utf8Bytes(text));
  const state = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ];
  for (let offset = 0; offset < bytes.length; offset += 64) {
    compress(state, bytes.slice(offset, offset + 64));
  }
  return state.map(hexWord).join("");
}
