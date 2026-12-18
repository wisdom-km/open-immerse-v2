import { dialog } from "electron";

import type {
  OpenedMarkdownFile,
  OpenFile,
  PathPick,
} from "@oi/feature-markdown/main";

import type { IpcCommandHandler } from "./ipc/ipc-router.js";

export type LibraryChannelResult =
  | { readonly ok: true; readonly value: unknown }
  | {
      readonly ok: false;
      readonly error: { readonly code: string; readonly retryable: boolean };
    };

export type OpenRouteInput =
  | { readonly kind: "dialog" }
  | { readonly kind: "dropped"; readonly path: string }
  | { readonly kind: "recent"; readonly recentId: string };

export type OpenRouteResult =
  | { readonly kind: "library"; readonly result: LibraryChannelResult }
  | { readonly kind: "dismissed" }
  | { readonly kind: "markdown"; readonly opened: OpenedMarkdownFile }
  | { readonly kind: "not_markdown" }
  | { readonly kind: "failed"; readonly code: string };

export type MarkdownOpenPort = {
  readonly openFile: OpenFile;
  readonly holdPick: (filePath: string) => void;
};

export type OpenTargetRouter = {
  readonly route: (input: OpenRouteInput) => Promise<OpenRouteResult>;
  readonly last: () => OpenRouteResult | null;
};

type RouterDeps = {
  readonly importPdf: (filePath: string) => Promise<LibraryChannelResult>;
  readonly markdown: MarkdownOpenPort;
  readonly pick: () => PathPick;
};

/**
 * 只认字面 `.md`。`.markdown` 与 `.MD` 都不是。
 * `.pdf` 大小写不敏感，避免把已有的 PDF 导入挡在分流外。
 */
export function classifyOpenTarget(
  filePath: string,
): "pdf" | "md" | "not_markdown" {
  const name = fileNameOf(filePath);
  if (name.endsWith(".md")) {
    return "md";
  }
  if (name.length >= 4 && name.slice(-4).toLowerCase() === ".pdf") {
    return "pdf";
  }
  return "not_markdown";
}

export function createOpenTargetRouter(deps: RouterDeps): OpenTargetRouter {
  const state: { last: OpenRouteResult | null } = { last: null };
  return {
    route(input) {
      return remember(deps, state, input);
    },
    last() {
      return state.last;
    },
  };
}

export function installRoutedLibraryOpens(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  importPdf: (filePath: string) => Promise<LibraryChannelResult>,
  markdown: MarkdownOpenPort,
  pick: () => PathPick = showOpenFileDialog,
): {
  readonly commands: ReadonlyMap<string, IpcCommandHandler>;
  readonly openRecent: (recentId: string) => Promise<OpenRouteResult>;
} {
  const router = createOpenTargetRouter({ importPdf, markdown, pick });
  const merged = new Map(commands);
  const previous = commands.get("library.import");
  merged.set("library.import", (payload, context) => {
    if (!isRecord(payload)) {
      return (
        previous?.(payload, context) ?? Promise.resolve(libraryCancelled())
      );
    }
    return libraryAnswer(router, { kind: "dialog" });
  });
  merged.set("library.importDropped", (_payload, context) => {
    const filePath = context.droppedFilePath;
    if (filePath === undefined || filePath.length === 0) {
      return Promise.resolve(invalidPayload());
    }
    return libraryAnswer(router, { kind: "dropped", path: filePath });
  });
  return {
    commands: merged,
    openRecent(recentId) {
      return router.route({ kind: "recent", recentId });
    },
  };
}

export function showOpenFileDialog(): PathPick {
  const selected = dialog.showOpenDialogSync({
    title: "打开文件",
    properties: ["openFile"],
    filters: [{ name: "PDF 或 Markdown", extensions: ["pdf", "md"] }],
  });
  const filePath = selected?.[0];
  if (filePath === undefined) {
    return { kind: "cancelled" };
  }
  return { kind: "chosen", filePath };
}

function remember(
  deps: RouterDeps,
  state: { last: OpenRouteResult | null },
  input: OpenRouteInput,
): Promise<OpenRouteResult> {
  return dispatch(deps, input).then((result) => {
    state.last = result;
    return result;
  });
}

function dispatch(
  deps: RouterDeps,
  input: OpenRouteInput,
): Promise<OpenRouteResult> {
  if (input.kind === "recent") {
    return openRecent(deps, input.recentId);
  }
  if (input.kind === "dropped") {
    return openKnownPath(deps, input.path, "dropped");
  }
  const picked = deps.pick();
  if (picked.kind === "cancelled") {
    return Promise.resolve({ kind: "dismissed" });
  }
  return openKnownPath(deps, picked.filePath, "dialog");
}

function openKnownPath(
  deps: RouterDeps,
  filePath: string,
  via: "dialog" | "dropped",
): Promise<OpenRouteResult> {
  const kind = classifyOpenTarget(filePath);
  if (kind === "pdf") {
    return deps.importPdf(filePath).then((result) => ({
      kind: "library" as const,
      result,
    }));
  }
  if (kind === "not_markdown") {
    return Promise.resolve({ kind: "not_markdown" });
  }
  return openMarkdown(deps, filePath, via);
}

function openMarkdown(
  deps: RouterDeps,
  filePath: string,
  via: "dialog" | "dropped",
): Promise<OpenRouteResult> {
  if (via === "dialog") {
    deps.markdown.holdPick(filePath);
    return fromOpened(deps.markdown.openFile({ kind: "dialog" }));
  }
  return fromOpened(
    deps.markdown.openFile({ kind: "dropped", path: filePath }),
  );
}

function openRecent(
  deps: RouterDeps,
  recentId: string,
): Promise<OpenRouteResult> {
  return fromOpened(deps.markdown.openFile({ kind: "recent", recentId }));
}

function fromOpened(opened: ReturnType<OpenFile>): Promise<OpenRouteResult> {
  return opened.then((result) => {
    if (result.ok) {
      return { kind: "markdown", opened: result.value };
    }
    if (result.error.code === "not_markdown") {
      return { kind: "not_markdown" };
    }
    return { kind: "failed", code: result.error.code };
  });
}

function libraryAnswer(
  router: OpenTargetRouter,
  input: OpenRouteInput,
): Promise<LibraryChannelResult> {
  return router.route(input).then((result) => libraryReply(result));
}

const LIBRARY_IMPORT_CODES = new Set([
  "cancelled",
  "not_pdf",
  "hash_mismatch",
  "not_markdown",
  "not_found",
  "permission_denied",
  "decode_failed",
  "too_large",
  "sender_rejected",
  "invalid_payload",
  "handler_threw",
]);

function libraryReply(result: OpenRouteResult): LibraryChannelResult {
  if (result.kind === "library") {
    return result.result;
  }
  if (result.kind === "markdown") {
    return { ok: true, value: { kind: "markdown" } };
  }
  if (result.kind === "not_markdown") {
    return { ok: false, error: { code: "not_markdown", retryable: false } };
  }
  if (result.kind === "failed") {
    return failedLibraryReply(result.code);
  }
  return libraryCancelled();
}

function failedLibraryReply(code: string): LibraryChannelResult {
  if (!LIBRARY_IMPORT_CODES.has(code)) {
    return libraryCancelled();
  }
  return { ok: false, error: { code, retryable: false } };
}

function libraryCancelled(): LibraryChannelResult {
  return { ok: false, error: { code: "cancelled", retryable: false } };
}

function invalidPayload(): LibraryChannelResult {
  return { ok: false, error: { code: "invalid_payload", retryable: false } };
}

function fileNameOf(filePath: string): string {
  const normalized = filePath.replaceAll("\\", "/");
  const slash = normalized.lastIndexOf("/");
  if (slash === -1) {
    return normalized;
  }
  return normalized.slice(slash + 1);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
