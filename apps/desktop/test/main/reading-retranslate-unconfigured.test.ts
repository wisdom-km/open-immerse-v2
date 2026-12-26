import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

vi.mock("electron", () => {
  return {
    app: {
      on() {
        return undefined;
      },
    },
    BrowserWindow: {
      getAllWindows: () => [],
    },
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

it("returns provider_not_configured when retranslate transport is unconfigured", async () => {
  const root = mkdtempSync(
    path.join(tmpdir(), "oitest-retranslate-unconfigured-"),
  );
  try {
    const { openWiredLibrary } = await import(
      "../../src/main/library-wiring.js"
    );
    const { createReadingPipeline } = await import(
      "../../src/main/reading-pipeline-wiring.js"
    );
    const { createSettingsEgressHost } = await import(
      "../../src/main/settings-egress-host.js"
    );
    const main = openWiredLibrary(path.join(root, "data"));
    try {
      expect(main.storage).not.toBeNull();
      if (main.storage === null) {
        return;
      }
      const host = createSettingsEgressHost({ storage: main.storage });
      const pipeline = createReadingPipeline(main, { egress: host });
      try {
        expect(pipeline.ports).not.toBeNull();
        if (pipeline.ports?.retranslateBlock === undefined) {
          throw new Error("retranslate missing");
        }
        const result = await pipeline.ports.retranslateBlock({
          documentId: "a".repeat(64),
          revisionId: "rev-1",
          currentRevisionId: "rev-1",
          sourceBlockId: "b1",
          blockKind: "paragraph",
          sourceText: "Hello.",
          jobId: "job-1",
          vendorId: "unconfigured",
          capability: "translate",
          providerId: "unconfigured",
          modelId: "unconfigured",
          targetLang: "zh-CN",
          polish: false,
          contextBefore: "",
          contextAfter: "",
          signal: new AbortController().signal,
        });
        expect(result).toEqual({
          ok: false,
          error: { code: "provider_not_configured" },
        });
      } finally {
        pipeline.close();
      }
    } finally {
      main.close();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
