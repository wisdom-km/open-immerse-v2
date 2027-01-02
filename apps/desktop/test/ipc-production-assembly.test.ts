import { expect, it } from "vitest";

import {
  registerIpcRouter,
  type IpcCommandHandler,
} from "../src/main/ipc/ipc-router.js";
import { libraryCommandChannels } from "../src/main/ipc/library-command-channels.js";
import { ipcRegistry } from "../src/main/ipc/registry.generated.js";
import { openDocumentChannel } from "../src/main/open-document-wiring.js";

it("covers the generated registry with the production command list", () => {
  const commands = ipcRegistry
    .filter((entry) => entry.kind === "command")
    .map((entry) => entry.channel);
  const handlers = new Map<string, IpcCommandHandler>(
    libraryCommandChannels.map((channel) => [channel, unusedHandler]),
  );
  handlers.set(openDocumentChannel, unusedHandler);
  handlers.set("parsing.getParseCapabilities", unusedHandler);
  handlers.set("settings.getParseServiceStatus", unusedHandler);
  handlers.set("settings.saveParseService", unusedHandler);
  handlers.set("settings.saveAiService", unusedHandler);
  handlers.set("settings.getAiServiceStatus", unusedHandler);
  handlers.set("settings.answerEgressConsent", unusedHandler);
  handlers.set("settings.withdrawEgressConsent", unusedHandler);
  handlers.set("settings.setEgressPromptEnabled", unusedHandler);
  handlers.set("settings.getEgressPromptEnabled", unusedHandler);
  handlers.set("settings.listEgressDestinations", unusedHandler);
  handlers.set("translation.startDocument", unusedHandler);
  handlers.set("translation.cancelDocument", unusedHandler);
  handlers.set("translation.getBlocks", unusedHandler);
  handlers.set("translation.retranslateBlock", unusedHandler);
  handlers.set("diagnostics.clearDebugLogs", unusedHandler);
  handlers.set("diagnostics.exportPack", unusedHandler);
  handlers.set("diagnostics.getState", unusedHandler);
  handlers.set("diagnostics.revealLogs", unusedHandler);
  handlers.set("diagnostics.setDebugMode", unusedHandler);
  handlers.set("shell.reportViewMenu", unusedHandler);
  handlers.set("pdfExtract.submitPageExtract", unusedHandler);
  handlers.set("markdown.openFile", unusedHandler);
  handlers.set("markdown.openFileDropped", unusedHandler);
  handlers.set("markdown.close", unusedHandler);
  handlers.set("markdown.listRecent", unusedHandler);
  handlers.set("markdown.getCapabilities", unusedHandler);
  handlers.set("markdown.readFile", unusedHandler);
  handlers.set("markdown.removeRecent", unusedHandler);
  handlers.set("markdown.revealInFolder", unusedHandler);
  handlers.set("markdown.revealRecentInFolder", unusedHandler);
  handlers.set("markdown.openExternal", unusedHandler);
  handlers.set("terms.get", unusedHandler);
  handlers.set("terms.answerExtractionConsent", unusedHandler);
  handlers.set("terms.retry", unusedHandler);
  handlers.set("terms.cancelExtraction", unusedHandler);
  handlers.set("terms.listGlossary", unusedHandler);
  handlers.set("terms.addGlossaryEntry", unusedHandler);
  handlers.set("terms.updateGlossaryEntry", unusedHandler);
  handlers.set("terms.deleteGlossaryEntry", unusedHandler);
  handlers.set("library.getBibliographicRecords", unusedHandler);
  handlers.set("notes.list", unusedHandler);
  handlers.set("notes.create", unusedHandler);
  handlers.set("notes.update", unusedHandler);
  handlers.set("notes.delete", unusedHandler);
  handlers.set("notes.reanchor", unusedHandler);
  handlers.set("notes.exportMarkdown", unusedHandler);
  handlers.set("notes.getNotesByIds", unusedHandler);
  handlers.set("qa.listSessions", unusedHandler);
  handlers.set("qa.getSession", unusedHandler);
  handlers.set("qa.ask", unusedHandler);
  handlers.set("qa.cancel", unusedHandler);
  handlers.set("qa.getSnapshot", unusedHandler);
  const count = registerIpcRouter({
    registry: ipcRegistry,
    handlers,
    bind() {
      return undefined;
    },
    acceptsSender() {
      return true;
    },
    logOversize() {
      return undefined;
    },
    logHandlerThrew() {
      return undefined;
    },
    nowIso() {
      return "2026-11-09T00:00:00.000Z";
    },
  });
  expect(commands.every((channel) => handlers.has(channel))).toBe(true);
  expect(count).toBe(commands.length);
  expect(commands).toContain("parsing.getParseCapabilities");
  expect(commands).toContain("shell.reportViewMenu");
});

it("rejects a production command list that omits the view menu", () => {
  const handlers = new Map<string, IpcCommandHandler>(
    libraryCommandChannels.map((channel) => [channel, unusedHandler]),
  );
  handlers.set(openDocumentChannel, unusedHandler);
  handlers.set("parsing.getParseCapabilities", unusedHandler);
  expect(() =>
    registerIpcRouter({
      registry: ipcRegistry,
      handlers,
      bind() {
        return undefined;
      },
      acceptsSender() {
        return true;
      },
      logOversize() {
        return undefined;
      },
      logHandlerThrew() {
        return undefined;
      },
      nowIso() {
        return "2026-11-09T00:00:00.000Z";
      },
    }),
  ).toThrow(/missing ipc handler/u);
});

function unusedHandler(): Promise<unknown> {
  return Promise.resolve({ ok: true, value: {} });
}
