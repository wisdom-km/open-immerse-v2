import type {
  ChatChunk,
  ChatRequest,
  ProviderFailure,
  ProviderRegistryRecord,
  Reservation,
} from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { createChatTransport, type ChatTransport } from "../index.js";
import {
  allowEgress,
  headerAuthorizer,
  memoryBudget,
  memoryImages,
  mockFetch,
  reservation,
} from "./fixtures.js";
import type { ChatContractTarget } from "./suite-target.js";

export type ContractRun = Readonly<{
  budget: ReturnType<typeof memoryBudget>;
  mocked: ReturnType<typeof mockFetch>;
  chat: ChatTransport;
}>;

export function mockedContractTransport(
  target: ChatContractTarget,
  handler: Parameters<typeof mockFetch>[0],
  record?: ProviderRegistryRecord,
): ContractRun {
  const mocked = mockFetch(handler);
  const budget = memoryBudget();
  return {
    budget,
    mocked,
    chat: createChatTransport({
      record: record ?? target.record,
      authorizer: headerAuthorizer(target.authHeaders),
      egress: allowEgress(),
      budget,
      images: memoryImages(),
      timeoutMs: 1000,
      capability: "translation",
      fetch: mocked.fetch,
    }),
  };
}

export async function collectChunks(
  chat: ChatTransport,
  request: ChatRequest,
  held: Reservation = reservation(),
  signal?: AbortSignal,
): Promise<Array<Result<ChatChunk, ProviderFailure>>> {
  const chunks: Array<Result<ChatChunk, ProviderFailure>> = [];
  for await (const chunk of chat.send(request, held, signal)) {
    chunks.push(chunk);
  }
  return chunks;
}
