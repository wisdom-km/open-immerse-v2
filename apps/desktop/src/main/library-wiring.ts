import {
  app,
  BrowserWindow,
  dialog,
  Menu,
  protocol,
  type MenuItem,
  type MenuItemConstructorOptions,
} from "electron";
import { platform } from "node:process";

import { createLibraryMain, type LibraryMain } from "@oi/feature-library/main";
import { settingsMigrationsDirectory } from "@oi/feature-settings/main";
import type { MigrationSource } from "@oi/platform-node";

import { attachM5Handlers, type OpenDocumentSession } from "./m5-wiring.js";
import { createMarkdownFileEvents } from "./markdown-events.js";
import { exportOpenNotes } from "./notes-export.js";
import { exportNotesEvent, notesExportMenuEntry } from "./notes-menu.js";
import { bindNotesReanchor } from "./notes-reanchor.js";
import { createNotesHost, type NotesHost } from "./notes-wiring.js";
import { createQaHost } from "./qa-wiring.js";
import { sidePanelMenuEntry } from "./side-panel-menu.js";
import {
  attachTermsHandlers,
  createTermsHost,
  termExtractionMigrationSources,
} from "./terms-wiring.js";
import { markdownCommandHandlers } from "./markdown-ipc.js";
import {
  createMarkdownHost,
  markdownMigrationSources,
  schemeMarkdownLimits,
} from "./markdown-wiring.js";
import { installRoutedLibraryOpens } from "./open-target-router.js";
import { wiredLibraryMigrations } from "./wired-library-migrations.js";

import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import { settingsAiCommandHandlers } from "./settings-ai-wiring.js";
import { createSettingsEgressHost } from "./settings-egress-host.js";
import { settingsCommandHandlers } from "./settings-wiring.js";
import {
  attachDiagnosticCommands,
  type DiagnosticHost,
} from "./diagnostic-commands.js";
import { createReadingAssetPath } from "./reading-asset-path.js";
import {
  handleReadingAssetProtocol,
  type ReadingAssetRegistrar,
} from "./reading-asset-protocol.js";
import {
  libraryCommandChannels,
  type LibraryCommandChannel,
} from "./ipc/library-command-channels.js";
import {
  applicationMenuTemplate,
  scriptForMenuEvent,
  type MenuItemSpec,
  type ShellMenuEntry,
} from "./library-menu.js";
import { termsMenuEntry, viewTermsEvent } from "./terms-menu.js";
import type { ViewShape, ViewSlotDescription } from "./view-menu-mirror.js";
import {
  createViewMenuGate,
  type ViewMenuCandidateGate,
  type ViewMenuGate,
} from "./view-menu-gate.js";
import { bindViewMenuLifecycle } from "./view-menu-lifecycle.js";
import { createViewMenuHandler } from "./view-menu-handler.js";
import type { ViewMenuEpoch, ViewMenuFloorWriter } from "./view-menu-epoch.js";
import {
  openDocumentChannel,
  openDocumentHandler,
} from "./open-document-wiring.js";
import {
  createReadingPipeline,
  readingPipelineCommandHandlers,
} from "./reading-pipeline-wiring.js";

export function startLibrary(
  dataRoot: string,
  register?: ReadingAssetRegistrar,
  epoch?: ViewMenuEpoch,
  diagnostics?: DiagnosticHost,
): ReadonlyMap<string, IpcCommandHandler> {
  const main = openWiredLibrary(dataRoot, settingsMigrationsDirectory(), [
    ...markdownMigrationSources(),
    ...termExtractionMigrationSources(),
  ]);
  const events = createMarkdownFileEvents();
  const markdown = createMarkdownHost(
    main.storage,
    schemeMarkdownLimits(),
    (event) => {
      events.publish(event);
    },
  );
  handleReadingAssetProtocol(
    createReadingAssetPath(main, dataRoot),
    register ?? registerReadingAsset,
    markdown.lookupAsset,
  );
  const egress =
    main.storage === null
      ? undefined
      : createSettingsEgressHost({ storage: main.storage });
  const pipeline = createReadingPipeline(
    main,
    egress === undefined ? {} : { egress },
  );
  const terms = main.storage === null ? null : createTermsHost(main.storage);
  const notes = createNotesHost({ dataRoot, storage: main.storage });
  const qa = createQaHost({ storage: main.storage, main, egress });
  const openDocument: OpenDocumentSession = { documentId: undefined };
  bindNotesReanchor(pipeline.ingest.adopter, notes);
  app.on("will-quit", () => {
    notes.close();
    qa.close();
    terms?.close();
    pipeline.close();
    markdown.closeHost();
    main.close();
  });
  const installed = installApplicationMenu(epoch, { notes, openDocument });
  void installed.ready.catch(() => undefined);
  const commands = attachM5Handlers(
    attachTermsHandlers(
      withReadingPipeline(
        hostCommands(main, markdown, events, diagnostics, egress),
        pipeline,
      ),
      terms,
    ),
    notes,
    qa,
    openDocument,
  );
  if (epoch === undefined) return commands;
  return withViewMenu(commands, epoch, installed.gate);
}

const startupViewMark = "unbound";

export function openWiredLibrary(
  dataRoot: string,
  settingsDirectory = settingsMigrationsDirectory(),
  extraMigrations: readonly MigrationSource[] = [],
): LibraryMain {
  return createLibraryMain({
    dataRoot,
    clock: { nowMs: () => Date.now() },
    pickPdf: {
      pick() {
        return pickPdf();
      },
    },
    migrations: wiredLibraryMigrations(settingsDirectory, extraMigrations),
  });
}

function hostCommands(
  main: LibraryMain,
  markdown: ReturnType<typeof createMarkdownHost>,
  events: ReturnType<typeof createMarkdownFileEvents>,
  diagnostics?: DiagnosticHost,
  egress?: ReturnType<typeof createSettingsEgressHost>,
): ReadonlyMap<string, IpcCommandHandler> {
  const commands = withMarkdownCommands(
    wiredLibraryCommands(main, diagnostics, egress),
    markdown,
    events,
  );
  if (main.storage === null) {
    return commands;
  }
  return installRoutedLibraryOpens(
    commands,
    (filePath) => main.handlers.importDropped(filePath),
    markdown,
  ).commands;
}

function withReadingPipeline(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  pipeline: ReturnType<typeof createReadingPipeline>,
): ReadonlyMap<string, IpcCommandHandler> {
  const merged = new Map(commands);
  for (const [channel, handler] of readingPipelineCommandHandlers(pipeline)) {
    merged.set(channel, handler);
  }
  return merged;
}

function withMarkdownCommands(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  markdown: ReturnType<typeof createMarkdownHost>,
  events: ReturnType<typeof createMarkdownFileEvents>,
): ReadonlyMap<string, IpcCommandHandler> {
  const merged = new Map(commands);
  for (const [channel, handler] of markdownCommandHandlers(markdown, events)) {
    merged.set(channel, handler);
  }
  return merged;
}

export function wiredLibraryCommands(
  main: LibraryMain,
  diagnostics?: DiagnosticHost,
  egress?: ReturnType<typeof createSettingsEgressHost>,
): ReadonlyMap<string, IpcCommandHandler> {
  return attachDiagnosticCommands(
    withParseCapabilities(
      withOpenDocument(commandMap(main), main),
      main,
      egress,
    ),
    main.storage,
    diagnostics,
  );
}

function withParseCapabilities(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  main: LibraryMain,
  egress?: ReturnType<typeof createSettingsEgressHost>,
): ReadonlyMap<string, IpcCommandHandler> {
  const merged = new Map(commands);
  for (const [channel, handler] of settingsCommandHandlers(
    main.storage,
    egress,
  )) {
    merged.set(channel, handler);
  }
  for (const [channel, handler] of settingsAiCommandHandlers(
    main.storage,
    egress,
  )) {
    merged.set(channel, handler);
  }
  return merged;
}

function withOpenDocument(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  main: LibraryMain,
): ReadonlyMap<string, IpcCommandHandler> {
  const merged = new Map(commands);
  merged.set(openDocumentChannel, openDocumentHandler(main));
  return merged;
}

function registerReadingAsset(
  scheme: string,
  handler: Parameters<ReadingAssetRegistrar>[1],
): void {
  protocol.handle(scheme, handler);
}

function pickPdf():
  | { readonly kind: "chosen"; readonly filePath: string }
  | { readonly kind: "cancelled" } {
  const selected = dialog.showOpenDialogSync({
    title: "打开文件",
    properties: ["openFile"],
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  const filePath = selected?.[0];
  if (filePath === undefined) {
    return { kind: "cancelled" };
  }
  return { kind: "chosen", filePath };
}

type InstalledMenu = {
  readonly menu: Menu;
  readonly descriptions: readonly ViewSlotDescription[];
};

type M5Menu = {
  readonly notes: NotesHost;
  readonly openDocument: OpenDocumentSession;
};

function installApplicationMenu(
  epoch?: ViewMenuEpoch,
  m5?: M5Menu,
): {
  readonly ready: Promise<void>;
  readonly gate: ViewMenuCandidateGate;
} {
  const held: { gate: ViewMenuGate | null; current: InstalledMenu | null } = {
    gate: null,
    current: null,
  };
  const gate = createViewMenuGate({
    replace(descriptions, shape) {
      const owner = held.gate;
      if (owner === null) return;
      const menu = buildMenu(descriptions, owner, shape, m5);
      held.current = { menu, descriptions };
      Menu.setApplicationMenu(menu);
    },
    postCheck() {
      const current = held.current;
      if (current === null) return false;
      return currentMenuMatches(current.menu, current.descriptions);
    },
    dispatch(event) {
      return dispatchMenu(event);
    },
  });
  held.gate = gate;
  if (epoch !== undefined) bindViewMenuLifecycle(epoch, gate);
  return { ready: gate.submit("none", startupViewMark), gate };
}

function withViewMenu(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  epoch: ViewMenuEpoch,
  gate: ViewMenuCandidateGate,
): ReadonlyMap<string, IpcCommandHandler> {
  const merged = new Map(commands);
  merged.set(
    "shell.reportViewMenu",
    createViewMenuHandler({
      epoch: floorWriter(epoch),
      gate,
      soleWindow,
    }),
  );
  return merged;
}

function floorWriter(
  epoch: ViewMenuEpoch,
): ViewMenuEpoch & ViewMenuFloorWriter {
  if (isFloorWriter(epoch)) return epoch;
  return {
    attach: (win) => {
      epoch.attach(win);
    },
    read: (id) => epoch.read(id),
    subscribe: (listener) => epoch.subscribe(listener),
    commitFloor: () => undefined,
  };
}

function isFloorWriter(
  epoch: ViewMenuEpoch,
): epoch is ViewMenuEpoch & ViewMenuFloorWriter {
  const candidate = epoch as ViewMenuEpoch & { commitFloor?: unknown };
  return typeof candidate.commitFloor === "function";
}

function soleWindow(): number | undefined {
  let windows: readonly BrowserWindow[];
  try {
    windows = BrowserWindow.getAllWindows();
  } catch {
    return undefined;
  }
  const live = windows.filter((win) => windowIsLive(win));
  if (live.length !== 1) return undefined;
  const id = live[0]?.webContents.id;
  return typeof id === "number" ? id : undefined;
}

function windowIsLive(win: BrowserWindow): boolean {
  if (typeof win.isDestroyed !== "function") return true;
  try {
    return !win.isDestroyed();
  } catch {
    return false;
  }
}

function buildMenu(
  descriptions: readonly ViewSlotDescription[],
  gate: ViewMenuGate,
  shape: ViewShape,
  m5?: M5Menu,
): Menu {
  return Menu.buildFromTemplate(
    applicationMenuTemplate(platform).map((entry) =>
      toMenuItem(entry, descriptions, gate, shape, m5),
    ),
  );
}

function toMenuItem(
  entry: ShellMenuEntry,
  descriptions: readonly ViewSlotDescription[],
  gate: ViewMenuGate,
  shape: ViewShape,
  m5?: M5Menu,
): MenuItemConstructorOptions {
  if ("role" in entry) return roleMenu(entry, descriptions, gate, shape, m5);
  return {
    label: entry.label,
    submenu: entry.items.map((item) =>
      menuEntry(item, descriptions, gate, shape, m5),
    ),
  };
}

function roleMenu(
  entry: Extract<ShellMenuEntry, { readonly role: string }>,
  descriptions: readonly ViewSlotDescription[],
  gate: ViewMenuGate,
  shape: ViewShape,
  m5?: M5Menu,
): MenuItemConstructorOptions {
  if (entry.role !== "appMenu") return { role: entry.role };
  return macApplicationMenu(entry.items, descriptions, gate, shape, m5);
}

function macApplicationMenu(
  items: readonly MenuItemSpec[],
  descriptions: readonly ViewSlotDescription[],
  gate: ViewMenuGate,
  shape: ViewShape,
  m5?: M5Menu,
): MenuItemConstructorOptions {
  return {
    label: applicationLabel(),
    submenu: [
      ...items.map((item) => menuEntry(item, descriptions, gate, shape, m5)),
      { type: "separator" },
      { role: "services" },
      { type: "separator" },
      { role: "hide" },
      { role: "hideOthers" },
      { role: "unhide" },
      { type: "separator" },
      { role: "quit" },
    ],
  };
}

function applicationLabel(): string {
  try {
    const name = app.getName();
    return name.length > 0 ? name : "Open Immerse";
  } catch {
    return "Open Immerse";
  }
}

function menuEntry(
  item: MenuItemSpec,
  descriptions: readonly ViewSlotDescription[],
  gate: ViewMenuGate,
  shape: ViewShape,
  m5?: M5Menu,
): MenuItemConstructorOptions {
  if (item.event === exportNotesEvent) {
    return notesExportMenuEntry(item, shape, () => {
      if (m5 === undefined) {
        return;
      }
      void exportOpenNotes(m5.notes, m5.openDocument);
    });
  }
  if (item.event === viewTermsEvent) {
    return termsMenuEntry(item, shape, (event) => {
      void dispatchMenu(event);
    });
  }
  if (item.event === "oi-view-notes" || item.event === "oi-view-qa") {
    return sidePanelMenuEntry(item, shape, (event) => {
      void dispatchMenu(event);
    });
  }
  const slot = descriptions.find(
    (description) => description.event === item.event,
  );
  if (slot === undefined) return commandEntry(item);
  return viewEntry(item, slot, gate);
}

function commandEntry(item: MenuItemSpec): MenuItemConstructorOptions {
  const click = () => {
    void dispatchMenu(item.event);
  };
  if (item.accelerator === undefined) return { label: item.label, click };
  return { label: item.label, accelerator: item.accelerator, click };
}

function viewEntry(
  item: MenuItemSpec,
  slot: ViewSlotDescription,
  gate: ViewMenuGate,
): MenuItemConstructorOptions {
  const click = (): void => {
    void gate.click(item.event).catch(() => undefined);
  };
  const entry = { id: slot.event, label: slot.label, click };
  if (item.accelerator === undefined) return entry;
  return { ...entry, accelerator: item.accelerator };
}

function currentMenuMatches(
  menu: Menu,
  descriptions: readonly ViewSlotDescription[],
): boolean {
  const current = readApplicationMenu();
  if (current !== menu) return false;
  const items = collectItems(current);
  for (const slot of descriptions) {
    if (!oneDescribedSlot(items, slot)) return false;
  }
  return true;
}

function readApplicationMenu(): Menu | undefined {
  try {
    const api = Menu as { getApplicationMenu?: () => Menu | null };
    if (typeof api.getApplicationMenu !== "function") return undefined;
    const current = api.getApplicationMenu();
    return current === null ? undefined : current;
  } catch {
    return undefined;
  }
}

function oneDescribedSlot(
  items: readonly MenuItem[],
  slot: ViewSlotDescription,
): boolean {
  const hits = items.filter((item) => item.id === slot.event);
  const hit = hits.length === 1 ? hits[0] : undefined;
  if (hit === undefined || hit.label !== slot.label) return false;
  return hit.type === "normal" && sameChecked(hit.checked, false);
}

function sameChecked(actual: unknown, expected: unknown): boolean {
  return actual === expected;
}

function collectItems(menu: {
  readonly items: readonly MenuItem[];
}): readonly MenuItem[] {
  const found: MenuItem[] = [];
  for (const item of menu.items) {
    found.push(item);
    const nested = childMenu(item);
    if (nested === undefined) continue;
    found.push(...collectItems(nested));
  }
  return found;
}

// Electron 45 在没有子菜单时把 submenu 做成 null，类型却是 Menu | undefined。
// 按对象展开会抛错，postCheck 失败，submit 履行后仍不留下已提交形状。
function childMenu(
  item: MenuItem,
): { readonly items: readonly MenuItem[] } | undefined {
  const nested: unknown = item.submenu;
  if (!hasMenuItems(nested)) return undefined;
  return nested;
}

function hasMenuItems(
  value: unknown,
): value is { readonly items: readonly MenuItem[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "items" in value &&
    Array.isArray(value.items)
  );
}

function dispatchMenu(eventName: string): Promise<void> {
  const win = BrowserWindow.getAllWindows()[0];
  if (win === undefined) {
    return Promise.resolve();
  }
  const script = scriptForMenuEvent(eventName);
  if (script === undefined) {
    return Promise.resolve();
  }
  return win.webContents.executeJavaScript(script).then(() => {
    return undefined;
  });
}

/** 测试断言四条阅读通道。生产 `startLibrary` 用这一张表。 */
export function commandMap(
  main: LibraryMain,
): ReadonlyMap<LibraryCommandChannel, IpcCommandHandler> {
  const handlers = main.handlers;
  const reading = main.reading;
  const bound: Record<LibraryCommandChannel, IpcCommandHandler> = {
    "library.import": (payload) => handlers.import(asImport(payload)),
    "library.importDropped": (_payload, context) =>
      importDropped(handlers, context.droppedFilePath),
    "library.list": (payload) => handlers.list(asList(payload)),
    "library.relocate": (payload) => handlers.relocate(asRelocate(payload)),
    "library.bindReadingAsset": (payload) =>
      reading.bindReadingAsset(asBind(payload)),
    "library.revokeReadingAsset": (payload) =>
      reading.revokeReadingAsset(asRevoke(payload)),
    "library.getProgressPage": (payload) =>
      reading.getProgressPage(asGetProgress(payload)),
    "library.setProgressPage": (payload) =>
      reading.setProgressPage(asSetProgress(payload)),
    "library.getBibliographicRecords": (payload) =>
      handlers.getBibliographicRecords(asBibliographic(payload)),
  };
  return new Map(
    libraryCommandChannels.map((channel) => [channel, bound[channel]]),
  );
}

function asImport(
  payload: unknown,
): Parameters<LibraryMain["handlers"]["import"]>[0] {
  if (typeof payload === "object" && payload !== null) {
    return payload;
  }
  return {};
}

function asList(
  payload: unknown,
): Parameters<LibraryMain["handlers"]["list"]>[0] {
  return payload as Parameters<LibraryMain["handlers"]["list"]>[0];
}

function asRelocate(
  payload: unknown,
): Parameters<LibraryMain["handlers"]["relocate"]>[0] {
  return payload as Parameters<LibraryMain["handlers"]["relocate"]>[0];
}

function asBind(
  payload: unknown,
): Parameters<LibraryMain["reading"]["bindReadingAsset"]>[0] {
  return payload as Parameters<LibraryMain["reading"]["bindReadingAsset"]>[0];
}

function asRevoke(
  payload: unknown,
): Parameters<LibraryMain["reading"]["revokeReadingAsset"]>[0] {
  return payload as Parameters<LibraryMain["reading"]["revokeReadingAsset"]>[0];
}

function asGetProgress(
  payload: unknown,
): Parameters<LibraryMain["reading"]["getProgressPage"]>[0] {
  return payload as Parameters<LibraryMain["reading"]["getProgressPage"]>[0];
}

function asSetProgress(
  payload: unknown,
): Parameters<LibraryMain["reading"]["setProgressPage"]>[0] {
  return payload as Parameters<LibraryMain["reading"]["setProgressPage"]>[0];
}

function asBibliographic(
  payload: unknown,
): Parameters<LibraryMain["handlers"]["getBibliographicRecords"]>[0] {
  return payload as Parameters<
    LibraryMain["handlers"]["getBibliographicRecords"]
  >[0];
}

function importDropped(
  handlers: LibraryMain["handlers"],
  absolutePath: string | undefined,
): ReturnType<LibraryMain["handlers"]["importDropped"]> {
  if (absolutePath === undefined) {
    return Promise.resolve({
      ok: false,
      error: { code: "invalid_payload", retryable: false },
    });
  }
  return handlers.importDropped(absolutePath);
}
