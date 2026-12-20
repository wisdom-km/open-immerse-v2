export async function* readSseLines(
  body: ReadableStream<Uint8Array> | null,
  fallbackText: string,
): AsyncIterable<string> {
  if (body === null) {
    for (const line of fallbackText.split(/\r?\n/)) {
      yield line;
    }
    return;
  }
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) {
      break;
    }
    buffer += decoder.decode(chunk.value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      yield line;
    }
  }
  buffer += decoder.decode();
  if (buffer !== "") {
    yield buffer;
  }
}

export function splitSseBlocks(text: string): readonly string[] {
  return text.split(/\r?\n\r?\n/);
}
