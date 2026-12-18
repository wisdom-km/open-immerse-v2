import { shell } from "electron";

import type { PathPick } from "@oi/feature-markdown/main";

import type { IpcCommandContext, IpcCommandHandler } from "./ipc/ipc-router.js";
import type { MarkdownFileEvents } from "./markdown-events.js";
import type { MarkdownHost } from "./markdown-wiring.js";
import { showOpenFileDialog } from "./open-target-router.js";

type CommandResult =
  | { readonly ok: true; readonly value: unknown }
  | {
      readonly ok: false;
      readonly error: { readonly code: string; readonly retryable: boolean };
    };

type OpenedView = {
  readonly source: unknown;
  readonly doc: unknown;
  readonly fileName: string;
  readonly title: string;
  readonly truncated: boolean;
  readonly links: unknown;
};

const OPEN_CODES = new Set([
  "not_found",
  "not_markdown",
  "permission_denied",
  "decode_failed",
  "too_large",
  "cancelled",
]);

const DROP_CODES = new Set([
  "not_found",
  "not_markdown",
  "permission_denied",
  "decode_failed",
  "too_large",
]);

const READ_CODES = new Set([
  "not_found",
  "permission_denied",
  "decode_failed",
  "too_large",
]);

const ID_CODES = new Set(["not_found"]);

export function markdownCommandHandlers(
  host: MarkdownHost,
  events: MarkdownFileEvents,
  pick: () => PathPick = showOpenFileDialog,
): ReadonlyMap<string, IpcCommandHandler> {
  return new Map<string, IpcCommandHandler>([
    [
      "markdown.openFile",
      (payload, context) => openFile({ host, events, pick }, payload, context),
    ],
    [
      "markdown.openFileDropped",
      (_payload, context) => openDropped(host, events, context),
    ],
    ["markdown.close", (payload) => closeFile(host, events, payload)],
    ["markdown.listRecent", () => listRecent(host)],
    ["markdown.getCapabilities", () => capabilities(host)],
    ["markdown.readFile", (payload) => readFile(host, payload)],
    ["markdown.removeRecent", (payload) => removeRecent(host, payload)],
    ["markdown.revealInFolder", (payload) => revealInFolder(host, payload)],
    [
      "markdown.revealRecentInFolder",
      (payload) => revealRecentInFolder(host, payload),
    ],
    ["markdown.openExternal", (payload) => openExternal(payload)],
  ]);
}

type OpenFileDeps = {
  readonly host: MarkdownHost;
  readonly events: MarkdownFileEvents;
  readonly pick: () => PathPick;
};

async function openFile(
  deps: OpenFileDeps,
  payload: unknown,
  context: IpcCommandContext,
): Promise<CommandResult> {
  const recentId = recentIdOf(payload);
  if (recentId !== undefined) {
    return finishOpen(
      deps,
      context,
      await deps.host.openFile({ kind: "recent", recentId }),
      OPEN_CODES,
    );
  }
  const picked = deps.pick();
  if (picked.kind === "cancelled") {
    return fail("cancelled");
  }
  deps.host.holdPick(picked.filePath);
  return finishOpen(
    deps,
    context,
    await deps.host.openFile({ kind: "dialog" }),
    OPEN_CODES,
  );
}

async function openDropped(
  host: MarkdownHost,
  events: MarkdownFileEvents,
  context: IpcCommandContext,
): Promise<CommandResult> {
  const filePath = context.droppedFilePath;
  if (filePath === undefined || filePath.length === 0) {
    return fail("invalid_payload");
  }
  return finishOpen(
    { host, events, pick: showOpenFileDialog },
    context,
    await host.openFile({ kind: "dropped", path: filePath }),
    DROP_CODES,
  );
}

function finishOpen(
  deps: OpenFileDeps,
  context: IpcCommandContext,
  result: Awaited<ReturnType<MarkdownHost["openFile"]>>,
  allowed: ReadonlySet<string>,
): CommandResult {
  if (!result.ok) {
    return fail(mappedCode(result.error.code, allowed, "not_found"));
  }
  const fileId = fileIdOf(result.value.source);
  if (fileId !== undefined) {
    deps.events.remember(fileId, context.senderWebContentsId);
  }
  return { ok: true, value: openView(result.value) };
}

function closeFile(
  host: MarkdownHost,
  events: MarkdownFileEvents,
  payload: unknown,
): Promise<CommandResult> {
  const fileId = idOf(payload, "fileId");
  if (fileId === undefined) {
    return Promise.resolve(fail("invalid_payload"));
  }
  const result = host.close({ fileId });
  if (!result.ok) {
    return Promise.resolve(
      fail(mappedCode(result.error.code, ID_CODES, "not_found")),
    );
  }
  events.forget(fileId);
  return Promise.resolve({ ok: true, value: {} });
}

function listRecent(host: MarkdownHost): Promise<CommandResult> {
  const result = host.listRecent();
  if (!result.ok) {
    return Promise.resolve(fail("not_found"));
  }
  return Promise.resolve({ ok: true, value: result.value });
}

function capabilities(host: MarkdownHost): Promise<CommandResult> {
  const result = host.getCapabilities();
  if (!result.ok) {
    return Promise.resolve(fail("not_found"));
  }
  return Promise.resolve({ ok: true, value: result.value });
}

async function readFile(
  host: MarkdownHost,
  payload: unknown,
): Promise<CommandResult> {
  const source = sourceOf(payload);
  if (source === undefined) {
    return fail("invalid_payload");
  }
  const result = await host.readFile({ source });
  if (!result.ok) {
    return fail(mappedCode(result.error.code, READ_CODES, "not_found"));
  }
  return {
    ok: true,
    value: {
      source,
      doc: result.value.doc,
      fileName: result.value.fileName,
      title: result.value.title,
      truncated: result.value.truncated,
      links: result.value.links,
    },
  };
}

function removeRecent(
  host: MarkdownHost,
  payload: unknown,
): Promise<CommandResult> {
  const recentId = idOf(payload, "recentId");
  if (recentId === undefined) {
    return Promise.resolve(fail("invalid_payload"));
  }
  const result = host.removeRecent(recentId);
  if (!result.ok) {
    return Promise.resolve(
      fail(mappedCode(result.error.code, ID_CODES, "not_found")),
    );
  }
  return Promise.resolve({ ok: true, value: {} });
}

function revealInFolder(
  host: MarkdownHost,
  payload: unknown,
): Promise<CommandResult> {
  const fileId = idOf(payload, "fileId");
  if (fileId === undefined) {
    return Promise.resolve(fail("invalid_payload"));
  }
  const filePath = host.pathFor(fileId);
  if (filePath === undefined) {
    return Promise.resolve(fail("not_found"));
  }
  shell.showItemInFolder(filePath);
  return Promise.resolve({ ok: true, value: {} });
}

function revealRecentInFolder(
  host: MarkdownHost,
  payload: unknown,
): Promise<CommandResult> {
  const recentId = idOf(payload, "recentId");
  if (recentId === undefined) {
    return Promise.resolve(fail("invalid_payload"));
  }
  const filePath = host.pathForRecent(recentId);
  if (filePath === undefined) {
    return Promise.resolve(fail("not_found"));
  }
  shell.showItemInFolder(filePath);
  return Promise.resolve({ ok: true, value: {} });
}

async function openExternal(payload: unknown): Promise<CommandResult> {
  const url = urlOf(payload);
  if (url === undefined) {
    return fail("invalid_payload");
  }
  if (!allowedExternal(url)) {
    return fail("rejected");
  }
  await shell.openExternal(url);
  return { ok: true, value: {} };
}

function openView(opened: OpenedView): OpenedView {
  return {
    source: opened.source,
    doc: opened.doc,
    fileName: opened.fileName,
    title: opened.title,
    truncated: opened.truncated,
    links: opened.links,
  };
}

function allowedExternal(url: string): boolean {
  try {
    const protocol = new URL(url).protocol.toLowerCase();
    return (
      protocol === "http:" || protocol === "https:" || protocol === "mailto:"
    );
  } catch {
    return false;
  }
}

function mappedCode(
  code: string,
  allowed: ReadonlySet<string>,
  fallback: string,
): string {
  if (allowed.has(code)) {
    return code;
  }
  return fallback;
}

function fail(code: string): CommandResult {
  return { ok: false, error: { code, retryable: false } };
}

function recentIdOf(payload: unknown): string | undefined {
  if (!isRecord(payload) || !("recentId" in payload)) {
    return undefined;
  }
  return typeof payload.recentId === "string" ? payload.recentId : undefined;
}

function idOf(payload: unknown, key: string): string | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }
  const value = payload[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function urlOf(payload: unknown): string | undefined {
  if (!isRecord(payload) || typeof payload.url !== "string") {
    return undefined;
  }
  return payload.url;
}

type ReadSource =
  | { readonly kind: "file"; readonly fileId: string }
  | {
      readonly kind: "vault";
      readonly vaultId: string;
      readonly fileId: string;
    };

function sourceOf(payload: unknown): ReadSource | undefined {
  if (!isRecord(payload) || !isRecord(payload.source)) {
    return undefined;
  }
  const source = payload.source;
  if (source.kind === "file" && typeof source.fileId === "string") {
    return { kind: "file", fileId: source.fileId };
  }
  if (
    source.kind === "vault" &&
    typeof source.vaultId === "string" &&
    typeof source.fileId === "string"
  ) {
    return { kind: "vault", vaultId: source.vaultId, fileId: source.fileId };
  }
  return undefined;
}

function fileIdOf(source: unknown): string | undefined {
  if (!isRecord(source) || typeof source.fileId !== "string") {
    return undefined;
  }
  return source.fileId;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
