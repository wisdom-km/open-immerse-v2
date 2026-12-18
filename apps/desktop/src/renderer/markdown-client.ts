import type { MarkdownReaderReady } from "@oi/feature-markdown/ui";

export type MarkdownSource =
  | { readonly fileId: string; readonly kind: "file" }
  | {
      readonly fileId: string;
      readonly kind: "vault";
      readonly vaultId: string;
    };

export type MarkdownOpened = {
  readonly source: MarkdownSource;
  readonly doc: MarkdownReaderReady["doc"];
  readonly fileName: string;
  readonly title: string;
  readonly truncated: boolean;
  readonly links: MarkdownReaderReady["links"];
};

export type MarkdownRecentEntry = {
  readonly recentId: string;
  readonly fileName: string;
  readonly folderName: string;
  readonly missing: boolean;
};

export type MarkdownFileEvent = {
  readonly change: "modified" | "deleted" | "renamed";
  readonly fileId: string;
  readonly revision?: string;
};

export type MarkdownCommandResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: string };

export type MarkdownClient = {
  listRecent(): Promise<readonly MarkdownRecentEntry[]>;
  openRecent(recentId: string): Promise<MarkdownCommandResult<MarkdownOpened>>;
  close(fileId: string): Promise<void>;
  readFile(
    source: MarkdownSource,
  ): Promise<MarkdownCommandResult<MarkdownOpened>>;
  removeRecent(recentId: string): Promise<void>;
  revealInFolder(fileId: string): Promise<void>;
  revealRecentInFolder(recentId: string): Promise<void>;
  openExternal(url: string): Promise<void>;
  onFileEvent(listener: (event: MarkdownFileEvent) => void): () => void;
};

type CommandResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly code: string } };

type DesktopMarkdown = {
  listRecent(
    input: Record<string, never>,
  ): Promise<CommandResult<readonly MarkdownRecentEntry[]>>;
  openFile(input: {
    readonly recentId?: string;
  }): Promise<CommandResult<MarkdownOpened>>;
  close(input: { readonly fileId: string }): Promise<unknown>;
  readFile(input: {
    readonly source: MarkdownSource;
  }): Promise<CommandResult<MarkdownOpened>>;
  removeRecent(input: { readonly recentId: string }): Promise<unknown>;
  revealInFolder(input: { readonly fileId: string }): Promise<unknown>;
  revealRecentInFolder(input: { readonly recentId: string }): Promise<unknown>;
  openExternal(input: { readonly url: string }): Promise<unknown>;
  onFileEvent(listener: (event: MarkdownFileEvent) => void): () => void;
};

export function desktopMarkdownClient(): MarkdownClient {
  return {
    async listRecent() {
      const markdown = readMarkdown();
      if (markdown === undefined) {
        return [];
      }
      const result = await markdown.listRecent({});
      if (!result.ok) {
        return [];
      }
      return result.value;
    },
    async openRecent(recentId) {
      return invokeOpened((markdown) => markdown.openFile({ recentId }));
    },
    async close(fileId) {
      const markdown = readMarkdown();
      if (markdown === undefined) {
        return;
      }
      await markdown.close({ fileId });
    },
    async readFile(source) {
      return invokeOpened((markdown) => markdown.readFile({ source }));
    },
    async removeRecent(recentId) {
      const markdown = readMarkdown();
      if (markdown === undefined) {
        return;
      }
      await markdown.removeRecent({ recentId });
    },
    async revealInFolder(fileId) {
      const markdown = readMarkdown();
      if (markdown === undefined) {
        return;
      }
      await markdown.revealInFolder({ fileId });
    },
    async revealRecentInFolder(recentId) {
      const markdown = readMarkdown();
      if (markdown === undefined) {
        return;
      }
      await markdown.revealRecentInFolder({ recentId });
    },
    async openExternal(url) {
      const markdown = readMarkdown();
      if (markdown === undefined) {
        return;
      }
      await markdown.openExternal({ url });
    },
    onFileEvent(listener) {
      const markdown = readMarkdown();
      if (markdown === undefined) {
        return () => undefined;
      }
      return markdown.onFileEvent(listener);
    },
  };
}

async function invokeOpened(
  run: (markdown: DesktopMarkdown) => Promise<CommandResult<MarkdownOpened>>,
): Promise<MarkdownCommandResult<MarkdownOpened>> {
  const markdown = readMarkdown();
  if (markdown === undefined) {
    return { ok: false, code: "handler_threw" };
  }
  const result = await run(markdown);
  if (!result.ok) {
    return { ok: false, code: result.error.code };
  }
  return { ok: true, value: result.value };
}

function readMarkdown(): DesktopMarkdown | undefined {
  const host = window as unknown as {
    readonly oi?: { readonly markdown?: DesktopMarkdown };
  };
  return host.oi?.markdown;
}
