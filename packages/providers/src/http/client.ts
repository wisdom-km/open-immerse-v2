import type { ProviderFailure } from "@oi/contracts";

import { providerFailure } from "../failure.js";
import { combineSignals, isAbortError } from "./abort.js";

export type FetchLike = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
    signal: AbortSignal;
    redirect: "error";
  },
) => Promise<Response>;

export type HttpSuccess = Readonly<{
  ok: true;
  status: number;
  headers: Headers;
  text: string;
  body: ReadableStream<Uint8Array> | null;
}>;

export type HttpFailure = Readonly<{
  ok: false;
  failure: ProviderFailure;
  status: number;
  headers: Headers;
  text: string;
}>;

export async function postJson(input: {
  fetch: FetchLike;
  url: string;
  headers: Record<string, string>;
  body: unknown;
  timeoutMs: number;
  signal?: AbortSignal;
  stream: boolean;
}): Promise<HttpSuccess | HttpFailure> {
  const signal = combineSignals(input.timeoutMs, input.signal);
  try {
    const response = await input.fetch(input.url, {
      method: "POST",
      headers: input.headers,
      body: JSON.stringify(input.body),
      signal,
      redirect: "error",
    });
    if (input.stream && response.ok) {
      return {
        ok: true,
        status: response.status,
        headers: response.headers,
        text: "",
        body: response.body,
      };
    }
    const text = await response.text();
    if (!response.ok) {
      return {
        ok: false,
        failure: providerFailure({
          kind: "service_failed",
          httpStatus: response.status,
        }),
        status: response.status,
        headers: response.headers,
        text,
      };
    }
    return {
      ok: true,
      status: response.status,
      headers: response.headers,
      text,
      body: null,
    };
  } catch (error) {
    if (isAbortError(error) || signal.aborted) {
      return {
        ok: false,
        failure: providerFailure({ kind: "timeout", retryable: false }),
        status: 0,
        headers: new Headers(),
        text: "",
      };
    }
    return {
      ok: false,
      failure: providerFailure({ kind: "service_failed" }),
      status: 0,
      headers: new Headers(),
      text: "",
    };
  }
}
