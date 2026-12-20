export async function* readSseLines(
  body: ReadableStream<Uint8Array> | null,
  fallbackText: string,
  signal?: AbortSignal,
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
  const onAbort = (): void => {
    void reader.cancel();
  };
  if (signal !== undefined) {
    if (signal.aborted) {
      throw abortError();
    }
    signal.addEventListener("abort", onAbort, { once: true });
  }
  try {
    for (;;) {
      throwIfAborted(signal);
      const chunk = await reader.read();
      throwIfAborted(signal);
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
  } catch (error) {
    if (signal?.aborted) {
      throw abortError();
    }
    throw error;
  } finally {
    signal?.removeEventListener("abort", onAbort);
    try {
      await reader.cancel();
    } catch {
      // The stream may already be closed or cancelled by abort.
    }
  }
}

export function splitSseBlocks(text: string): readonly string[] {
  return text.split(/\r?\n\r?\n/);
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) {
    throw abortError();
  }
}

function abortError(): Error {
  const error = new Error("aborted");
  error.name = "AbortError";
  return error;
}
