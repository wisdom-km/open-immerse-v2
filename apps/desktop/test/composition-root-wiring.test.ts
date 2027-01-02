import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it, vi } from "vitest";

const shell = vi.hoisted(() => ({
  dataRoot: "",
  onQuit: [] as Array<() => void>,
  handled: [] as string[],
}));

vi.mock("electron", () => {
  return {
    app: {
      getPath() {
        return shell.dataRoot;
      },
      getVersion() {
        return "0.0.0";
      },
      on(event: string, listener: () => void) {
        if (event === "will-quit") {
          shell.onQuit.push(listener);
        }
      },
    },
    BrowserWindow: { getAllWindows: () => [] },
    dialog: {
      showOpenDialogSync: () => [],
      showSaveDialogSync: () => undefined,
    },
    ipcMain: {
      handle(channel: string) {
        shell.handled.push(channel);
      },
    },
    Menu: {
      setApplicationMenu: () => undefined,
      buildFromTemplate: () => [],
    },
    protocol: {
      handle() {
        return undefined;
      },
    },
    safeStorage: {
      isEncryptionAvailable() {
        return false;
      },
    },
    shell: {
      openPath() {
        return Promise.resolve("");
      },
    },
  };
});

it("starts composition-root wiring and cleans up on quit", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-composition-root-"));
  shell.dataRoot = path.join(root, "data");
  const { startMainLogger } = await import("../src/main/composition-root.js");
  const { createViewMenuEpoch } = await import(
    "../src/main/view-menu-epoch.js"
  );
  try {
    startMainLogger(createViewMenuEpoch());
    expect(shell.handled.length).toBeGreaterThan(0);
    expect(shell.handled).toContain("library.list");
    expect(shell.handled).toContain("library.getBibliographicRecords");
    expect(shell.handled).toContain("notes.list");
    expect(shell.handled).toContain("qa.ask");
    expect(shell.handled).toContain("translation.startDocument");
    expect(shell.handled).toContain("settings.saveAiService");
    expect(shell.handled).toContain("pdfExtract.submitPageExtract");
    expect(
      shell.handled.filter(
        (channel) => channel === "translation.startDocument",
      ),
    ).toHaveLength(1);
    expect(
      shell.handled.filter((channel) => channel === "settings.saveAiService"),
    ).toHaveLength(1);
    expect(new Set(shell.handled).size).toBe(shell.handled.length);
    expect(shell.onQuit.length).toBeGreaterThan(0);
    for (const listener of shell.onQuit.splice(0)) {
      listener();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 15_000);
