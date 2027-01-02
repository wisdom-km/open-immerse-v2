import { Buffer } from "node:buffer";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createLibraryMain } from "@oi/feature-library/main";
import { settingsMigrationsDirectory } from "@oi/feature-settings/main";
import { readSliceMigrations } from "@oi/platform-node";
import { expect, it, vi } from "vitest";

import { createDesktopBudget } from "../../src/main/budget-wiring.js";
import { createLiveQaProvider } from "../../src/main/qa-provider.js";
import { createSettingsEgressHost } from "../../src/main/settings-egress-host.js";
import { mockFetch } from "./provider-fakes.js";

vi.mock("electron", () => {
  return {
    safeStorage: {
      isEncryptionAvailable() {
        return true;
      },
      encryptString(plain: string) {
        return Buffer.from(plain, "utf8");
      },
      decryptString(buffer: Uint8Array) {
        return Buffer.from(buffer).toString("utf8");
      },
    },
  };
});

it("sends stream true and yields sse deltas for a qa binding", async () => {
  await withQaProvider(async ({ provider, fetchCalls }) => {
    const chunks: string[] = [];
    for await (const chunk of provider.ask(askInput(), undefined)) {
      chunks.push(chunk.ok ? chunk.value.textDelta : "err");
    }
    expect(chunks).toEqual(["你", "好", ""]);
    const body = JSON.parse(fetchCalls[0]?.body ?? "{}") as {
      stream?: boolean;
    };
    expect(body.stream).toBe(true);
    expect(provider.capabilities().streaming).toBe(true);
  });
});

it("stops a streaming qa answer when the caller aborts", async () => {
  await withQaProvider(
    async ({ provider }) => {
      const controller = new AbortController();
      const chunks: string[] = [];
      const pending = (async () => {
        for await (const chunk of provider.ask(askInput(), controller.signal)) {
          if (chunk.ok) {
            chunks.push(chunk.value.textDelta);
            controller.abort();
          } else {
            chunks.push(chunk.error.kind);
          }
        }
      })();
      await pending;
      expect(chunks[0]).toBe("你");
      expect(chunks.includes("cancelled") || chunks.includes("timeout")).toBe(
        true,
      );
    },
    { hanging: true },
  );
});

async function withQaProvider(
  work: (input: {
    readonly provider: ReturnType<typeof createLiveQaProvider>;
    readonly fetchCalls: Array<{ url: string; body: string }>;
  }) => Promise<void>,
  options: { readonly hanging?: boolean } = {},
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-qa-stream-"));
  const migrations = readSliceMigrations(
    "settings",
    settingsMigrationsDirectory(),
  );
  const main = createLibraryMain({
    dataRoot: path.join(root, "data"),
    clock: { nowMs: () => Date.now() },
    pickPdf: {
      pick() {
        return { kind: "cancelled" };
      },
    },
    migrations: migrations.ok ? migrations.value : null,
  });
  try {
    expect(main.storage).not.toBeNull();
    if (main.storage === null) {
      return;
    }
    main.storage.execute(
      `INSERT INTO set_providers (
        vendor_id, format, base_url, model_id, allowed_hosts, purpose, credential_slot
      ) VALUES (?, 'openai-chat', 'https://api.example.test/v1', 'qa-model', ?, 'qa', 'ai_qa')`,
      ["vendor-qa", JSON.stringify(["api.example.test"])],
    );
    mkdirSync(path.dirname(main.storage.layout.secretsFile), {
      recursive: true,
    });
    writeFileSync(
      main.storage.layout.secretsFile,
      JSON.stringify({
        v: 1,
        slots: {
          ai_qa: Buffer.from("oitest_qa_stream_key", "utf8").toString("base64"),
        },
      }),
    );
    const egress = createSettingsEgressHost({ storage: main.storage });
    egress.setPrompt(false);
    const budget = createDesktopBudget(main.storage);
    const mocked =
      options.hanging === true
        ? mockFetch(() => hangingSse())
        : mockFetch(() =>
            sseResponse(
              [
                'data: {"choices":[{"delta":{"content":"你"}}]}',
                'data: {"choices":[{"delta":{"content":"好"}}]}',
                'data: {"choices":[],"usage":{"total_tokens":4}}',
                "data: [DONE]",
                "",
              ].join("\n"),
            ),
          );
    const provider = createLiveQaProvider({
      storage: main.storage,
      egress,
      budget: budget.gate,
      fetch: mocked.fetch,
    });
    await work({ provider, fetchCalls: mocked.calls });
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
}

function askInput(): Parameters<
  ReturnType<typeof createLiveQaProvider>["ask"]
>[0] {
  return {
    question: "这篇论文讲什么",
    context: { kind: "text" as const, text: "abstract", captions: [] },
    history: [],
    reservation: { id: "res-qa-stream" as never },
  };
}

function sseResponse(text: string): Response {
  return new Response(text, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

function hangingSse(): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        encoder.encode('data: {"choices":[{"delta":{"content":"你"}}]}\n\n'),
      );
    },
  });
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}
