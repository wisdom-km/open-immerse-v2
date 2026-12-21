import { expect, it } from "vitest";

import { createTranslateBlock } from "../../src/index.js";
import {
  createEmptyGlossary,
  createFakeBudgetGate,
  createFakeTranslationProvider,
  createFixedClock,
  createImmediateDelay,
  createMemoryTranslationStore,
  refusingBudget,
} from "../../src/testing/index.js";

it("translates a block, reserves with documentId, and settles usage", async () => {
  const env = setup({
    text: "损失 ⟦f1⟧ 下降。",
  });
  const result = await env.translate(baseInput("The loss $x$ decreases."));
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.block.status).toBe("success");
  expect(result.value.block.markdown).toContain("$x$");
  expect(env.budget.reserves[0]?.documentId).toBe("doc-1");
  expect(env.budget.settled).toHaveLength(1);
  expect(env.provider.calls).toHaveLength(1);
});

it("AC-02 reuses cache and does not reserve budget", async () => {
  const env = setup({ text: "损失 ⟦f1⟧ 下降。" });
  const first = await env.translate(baseInput("The loss $x$ decreases."));
  expect(first.ok).toBe(true);
  const second = await env.translate({
    ...baseInput("The loss $x$ decreases."),
    sourceBlockId: "b-2",
  });
  expect(second.ok && second.value.reusedCache).toBe(true);
  expect(env.provider.calls).toHaveLength(1);
  expect(env.budget.reserves).toHaveLength(1);
});

it("AC-06 returns budget_exhausted and sends zero requests", async () => {
  const env = setup({
    text: "unused",
    refuse: true,
  });
  const result = await env.translate(baseInput("Hello 3."));
  expect(result).toEqual({ ok: false, error: { code: "budget_exhausted" } });
  expect(env.provider.calls).toHaveLength(0);
});

it("AC-72 identity blocks skip provider and budget", async () => {
  const env = setup({ text: "unused" });
  const result = await env.translate(baseInput("$$a+b$$"));
  expect(result.ok && result.value.block.status).toBe("success");
  expect(result.ok && result.value.block.model.providerId).toBe("identity");
  expect(env.provider.calls).toHaveLength(0);
  expect(env.budget.reserves).toHaveLength(0);
});

it("releases budget when the caller cancels", async () => {
  const env = setup({
    text: "unused",
    fail: { kind: "cancelled", retryable: false, retryAfterMs: null },
  });
  const result = await env.translate({
    ...baseInput("Hello world."),
    signal: { aborted: false },
  });
  expect(result).toEqual({ ok: false, error: { code: "cancelled" } });
  expect(env.budget.released.length).toBeGreaterThan(0);
  expect(env.store.listRevisionBlocks("doc-1", "rev-1")).toHaveLength(0);
});

it("marks integrity failure as check_failed and does not retry", async () => {
  const env = setup({ text: "译文丢掉了公式。" });
  const result = await env.translate(baseInput("The loss $x$ decreases."));
  expect(result.ok && result.value.block.status).toBe("failed");
  expect(result.ok && result.value.block.failureKind).toBe("check_failed");
  expect(result.ok && result.value.block.markdown).toBeNull();
  expect(env.provider.calls).toHaveLength(1);
  expect(
    env.store.readCache(result.ok ? result.value.block.cacheKey : ""),
  ).toBe(undefined);
});

it("releases a reservation when the provider throws", async () => {
  const env = setup({
    script: () => {
      throw new Error("provider exploded");
    },
  });
  await expect(env.translate(baseInput("Hello."))).rejects.toThrow(
    "provider exploded",
  );
  expect(env.budget.released.length).toBeGreaterThan(0);
  expect(env.budget.settled).toHaveLength(0);
});

it("retries timeout and then succeeds when the provider is idempotent", async () => {
  let calls = 0;
  const env = setup({
    idempotent: true,
    script: () => {
      calls += 1;
      if (calls === 1) {
        return {
          ok: false as const,
          error: {
            kind: "timeout" as const,
            retryable: true,
            retryAfterMs: null,
          },
        };
      }
      return { ok: true as const, text: "你好。" };
    },
  });
  const result = await env.translate(baseInput("Hello."));
  expect(result.ok && result.value.block.status).toBe("success");
  expect(env.provider.calls).toHaveLength(2);
  expect(env.budget.settled).toHaveLength(2);
  expect(env.delay.waits).toEqual([1000]);
});

it("does not retry timeout when the provider is not idempotent", async () => {
  const env = setup({
    idempotent: false,
    script: () => ({
      ok: false as const,
      error: {
        kind: "timeout" as const,
        retryable: true,
        retryAfterMs: null,
      },
    }),
  });
  const result = await env.translate(baseInput("Hello."));
  expect(result.ok && result.value.block.status).toBe("failed");
  expect(result.ok && result.value.block.failureKind).toBe("network");
  expect(env.provider.calls).toHaveLength(1);
  expect(env.budget.reserves).toHaveLength(1);
  expect(env.budget.settled).toHaveLength(1);
  expect(env.delay.waits).toEqual([]);
});

it("retries rate_limited and service_failed when the provider is not idempotent", async () => {
  let rateCalls = 0;
  const rateLimited = setup({
    idempotent: false,
    script: () => {
      rateCalls += 1;
      if (rateCalls === 1) {
        return {
          ok: false as const,
          error: {
            kind: "rate_limited" as const,
            retryable: true,
            retryAfterMs: 2500,
          },
        };
      }
      return { ok: true as const, text: "你好。" };
    },
  });
  const rateResult = await rateLimited.translate(baseInput("Hello."));
  expect(rateResult.ok && rateResult.value.block.status).toBe("success");
  expect(rateLimited.provider.calls).toHaveLength(2);
  expect(rateLimited.delay.waits).toEqual([2500]);

  let serviceCalls = 0;
  const serviceFailed = setup({
    idempotent: false,
    script: () => {
      serviceCalls += 1;
      if (serviceCalls === 1) {
        return {
          ok: false as const,
          error: {
            kind: "service_failed" as const,
            retryable: true,
            retryAfterMs: null,
          },
        };
      }
      return { ok: true as const, text: "你好。" };
    },
  });
  const serviceResult = await serviceFailed.translate(baseInput("Hello."));
  expect(serviceResult.ok && serviceResult.value.block.status).toBe("success");
  expect(serviceFailed.provider.calls).toHaveLength(2);
  expect(serviceFailed.delay.waits).toEqual([1000]);
});

function setup(options: {
  text?: string;
  refuse?: boolean;
  idempotent?: boolean;
  fail?: {
    kind: "cancelled";
    retryable: false;
    retryAfterMs: null;
  };
  script?: Parameters<typeof createFakeTranslationProvider>[0];
}) {
  const store = createMemoryTranslationStore();
  const budget = createFakeBudgetGate(
    options.refuse === true ? { refuse: refusingBudget() } : undefined,
  );
  const provider = createFakeTranslationProvider(
    options.script ??
      (options.fail === undefined
        ? { ok: true, text: options.text ?? "你好。" }
        : { ok: false, error: options.fail }),
    options.idempotent === undefined
      ? undefined
      : { idempotent: options.idempotent },
  );
  const delay = createImmediateDelay();
  return {
    store,
    budget,
    provider,
    delay,
    translate: createTranslateBlock({
      store,
      provider,
      budget,
      glossary: createEmptyGlossary(),
      clock: createFixedClock(),
      delay,
    }),
  };
}

function baseInput(sourceText: string) {
  return {
    documentId: "doc-1",
    revisionId: "rev-1",
    currentRevisionId: "rev-1",
    sourceBlockId: "b-1",
    blockKind: "paragraph" as const,
    sourceText,
    version: 1,
    jobId: "job-1",
    vendorId: "openai",
    capability: "translation",
    providerId: "openai",
    modelId: "gpt-6.3-astra",
    targetLang: "zh-CN" as const,
    polish: false,
    contextBefore: "",
    contextAfter: "",
    mode: "translatePage" as const,
  };
}
