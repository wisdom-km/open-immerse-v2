import { Buffer } from "node:buffer";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { settingsMigrationsDirectory } from "@oi/feature-settings/main";
import { librarySourcePath, type AppStorage } from "@oi/platform-node";
import { expect, it, vi } from "vitest";

import type { IpcCommandContext } from "../../src/main/ipc/ipc-router.js";
import { openWiredLibrary } from "../../src/main/library-wiring.js";
import { markdownMigrationSources } from "../../src/main/markdown-wiring.js";
import { createDesktopBudget } from "../../src/main/budget-wiring.js";
import { wrapTermsBudgetGate } from "../../src/main/terms-budget-gate.js";
import { createDesktopTextLayerSource } from "../../src/main/terms-text-layer.js";
import {
  createTermsHost,
  termExtractionMigrationSources,
} from "../../src/main/terms-wiring.js";
import { blankPdf } from "../../e2e/blank-pdf.js";

vi.mock("electron", () => {
  return {
    app: {
      on() {
        return undefined;
      },
    },
    BrowserWindow: { getAllWindows: () => [] },
    dialog: { showOpenDialogSync: () => [] },
    Menu: {
      setApplicationMenu: () => undefined,
      buildFromTemplate: () => [],
    },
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

const DOC = "cd".repeat(32);
const context: IpcCommandContext = {
  requestId: "terms-real-device",
  senderWebContentsId: 0,
};

it("reads a local PDF text layer when page facts were never written", async () => {
  await withHost(async ({ host, storage }) => {
    seedLibraryPdf(storage, textPdf("Attention Is All You Need"));
    seedProvider(storage);
    const layer = await createDesktopTextLayerSource(storage).read(DOC);
    expect(layer?.pages[0]?.text).toContain("Attention Is All You Need");
    expect(JSON.stringify(layer)).not.toContain("source.pdf");
    expect(await call(host, "terms.get", { documentId: DOC })).toMatchObject({
      ok: true,
      value: { status: "needs_consent" },
    });
  });
});

it("reports no text layer only when the local PDF has no glyphs", async () => {
  await withHost(async ({ host, storage }) => {
    seedLibraryPdf(storage, Buffer.from(blankPdf(1), "utf8"));
    seedProvider(storage);
    expect(await call(host, "terms.get", { documentId: DOC })).toMatchObject({
      ok: true,
      value: { status: "no_text_layer" },
    });
  });
});

it("reopens consent after decline when retry is requested", async () => {
  await withHost(async ({ host, storage }) => {
    seedLibraryPdf(storage, textPdf("Attention Is All You Need"));
    seedProvider(storage);
    expect(
      await call(host, "terms.answerExtractionConsent", {
        documentId: DOC,
        decision: "cancel",
      }),
    ).toMatchObject({ ok: true, value: { status: "declined" } });
    expect(await call(host, "terms.retry", { documentId: DOC })).toMatchObject({
      ok: false,
      error: { code: "consent_required" },
    });
    expect(await call(host, "terms.get", { documentId: DOC })).toMatchObject({
      ok: true,
      value: { status: "needs_consent" },
    });
  });
});

it("does not treat a fresh library budget as exhausted", async () => {
  await withHost(async ({ host, storage }) => {
    seedLibraryPdf(storage, textPdf("Attention Is All You Need"));
    seedProvider(storage);
    const reserved = await wrapTermsBudgetGate(
      createDesktopBudget(storage),
    ).reserve({
      vendorId: "vendor-a",
      capability: "term-extraction",
      jobId: jobId("term-budget"),
      documentId: DOC,
      requests: 1,
      pages: 1,
      tokens: 12,
    });
    expect(reserved.ok).toBe(true);
    await call(host, "terms.answerExtractionConsent", {
      documentId: DOC,
      decision: "once",
    });
    const state = await call(host, "terms.get", { documentId: DOC });
    expect(state).not.toMatchObject({
      ok: true,
      value: { status: "failed", failureKind: "budget_exhausted" },
    });
  });
});

it("keeps budget_exhausted when an explicit request cap is zero", async () => {
  await withHost(async ({ storage }) => {
    seedLibraryPdf(storage, textPdf("Attention Is All You Need"));
    const budget = createDesktopBudget(storage);
    budget.setBudgetLimits({
      limits: {
        mode: "limited",
        totalAmount: null,
        windows: { document: null, day: null, month: null },
        accounts: [
          {
            vendorId: "vendor-a",
            capability: "term-extraction",
            caps: {
              amount: null,
              requests: 0,
              pages: 200,
              tokens: 10000,
              windows: { document: null, day: null, month: null },
            },
          },
        ],
      },
      prices: [],
    });
    const reserved = await wrapTermsBudgetGate(budget).reserve({
      vendorId: "vendor-a",
      capability: "term-extraction",
      jobId: jobId("term-capped"),
      documentId: DOC,
      requests: 1,
      pages: 1,
      tokens: 12,
    });
    expect(reserved).toMatchObject({
      ok: false,
      error: { code: "budget_exhausted" },
    });
  });
});

it("treats a default bud_limits row as an unset placeholder budget", async () => {
  await withHost(async ({ storage }) => {
    seedLibraryPdf(storage, textPdf("Attention Is All You Need"));
    createDesktopBudget(storage);
    storage.execute(
      `INSERT INTO bud_limits (
        id, mode, total_amount, document_amount, day_amount, month_amount, accounts_json
      ) VALUES (1, 'limited', NULL, NULL, NULL, NULL, '[]')`,
    );
    const reserved = await wrapTermsBudgetGate(
      createDesktopBudget(storage),
    ).reserve({
      vendorId: "vendor-a",
      capability: "term-extraction",
      jobId: jobId("term-default-row"),
      documentId: DOC,
      requests: 1,
      pages: 1,
      tokens: 12,
    });
    expect(reserved.ok).toBe(true);
  });
});

async function withHost(
  work: (input: {
    readonly host: ReturnType<typeof createTermsHost>;
    readonly storage: AppStorage;
  }) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-terms-device-"));
  const main = openWiredLibrary(
    path.join(root, "data"),
    settingsMigrationsDirectory(),
    [...markdownMigrationSources(), ...termExtractionMigrationSources()],
  );
  try {
    expect(main.storage).not.toBeNull();
    if (main.storage === null) {
      return;
    }
    const host = createTermsHost(main.storage);
    try {
      await work({ host, storage: main.storage });
    } finally {
      host.close();
    }
  } finally {
    main.close();
    rmSync(root, { recursive: true, force: true });
  }
}

function seedLibraryPdf(storage: AppStorage, bytes: Uint8Array): void {
  storage.execute(
    `INSERT INTO lib_entries (id, file_name, title, original_path, added_at)
     VALUES (?, 'paper.pdf', 'Paper', '/tmp/secret-paper.pdf', '2026-01-01T00:00:00.000Z')`,
    [DOC],
  );
  const located = librarySourcePath(storage.layout, DOC);
  if (!located.ok) {
    throw new Error("library path");
  }
  mkdirSync(path.dirname(located.value), { recursive: true });
  writeFileSync(located.value, bytes);
}

function seedProvider(storage: AppStorage): void {
  storage.execute(
    `INSERT INTO set_providers (
      vendor_id, format, base_url, model_id, allowed_hosts, purpose, credential_slot
    ) VALUES (?, 'openai-chat', 'https://api.example.test/v1', 'model-a', ?, 'term-extraction', 'ai_term_extraction')`,
    ["vendor-a", JSON.stringify(["api.example.test"])],
  );
}

async function call(
  host: ReturnType<typeof createTermsHost>,
  channel: string,
  payload: unknown,
): Promise<unknown> {
  return host.handlers.get(channel)?.(payload, context);
}

function jobId(
  value: string,
): Parameters<ReturnType<typeof wrapTermsBudgetGate>["reserve"]>[0]["jobId"] {
  return value as Parameters<
    ReturnType<typeof wrapTermsBudgetGate>["reserve"]
  >[0]["jobId"];
}

function textPdf(text: string): Buffer {
  const stream = `BT /F1 12 Tf 20 200 Td (${text}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${String(stream.length)} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(body, "utf8"));
    body += `${String(index + 1)} 0 obj\n${object}\nendobj\n`;
  }
  const xrefAt = Buffer.byteLength(body, "utf8");
  body += `xref\n0 ${String(objects.length + 1)}\n`;
  body += "0000000000 65535 f \n";
  for (const offset of offsets.slice(1)) {
    body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${String(objects.length + 1)} /Root 1 0 R >>\n`;
  body += `startxref\n${String(xrefAt)}\n%%EOF\n`;
  return Buffer.from(body, "utf8");
}
