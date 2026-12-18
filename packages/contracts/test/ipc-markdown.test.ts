import { type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { expect, expectTypeOf, it } from "vitest";

import type {
  IpcCommandDescriptor,
  IpcEventDescriptor,
} from "../src/ipc/descriptor.js";
import { ipcTransportErrors } from "../src/ipc/error-codes.js";
import {
  closeMarkdown,
  getMarkdownCapabilities,
  listMarkdownRecent,
  markdownIpc,
  onMarkdownFileEvent,
  openMarkdownDropped,
  openMarkdownExternal,
  openMarkdownFile,
  readMarkdownFile,
  removeMarkdownRecent,
  revealMarkdownInFolder,
  revealRecentMarkdownInFolder,
  type MarkdownChannel,
  type MarkdownCommands,
  type MarkdownOpenFileResult,
} from "../src/ipc/markdown.js";
import type {
  MdDocumentWindow,
  MdFileEvent,
  MdSource,
  ResolvedLink,
} from "../src/markdown.js";

const idempotentByChannel = {
  "markdown.openFile": false,
  "markdown.openFileDropped": false,
  "markdown.close": false,
  "markdown.listRecent": true,
  "markdown.getCapabilities": true,
  "markdown.readFile": true,
  "markdown.removeRecent": false,
  "markdown.revealInFolder": false,
  "markdown.revealRecentInFolder": false,
  "markdown.openExternal": false,
} as const;

const transportByChannel = {
  "markdown.openFile": "invoke",
  "markdown.openFileDropped": "dropped-file",
  "markdown.close": "invoke",
  "markdown.listRecent": "invoke",
  "markdown.getCapabilities": "invoke",
  "markdown.onFileEvent": "invoke",
  "markdown.readFile": "invoke",
  "markdown.removeRecent": "invoke",
  "markdown.revealInFolder": "invoke",
  "markdown.revealRecentInFolder": "invoke",
  "markdown.openExternal": "invoke",
} as const;

const errorsByChannel = {
  "markdown.openFile": [
    "not_found",
    "not_markdown",
    "permission_denied",
    "decode_failed",
    "too_large",
    "cancelled",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ],
  "markdown.openFileDropped": [
    "not_found",
    "not_markdown",
    "permission_denied",
    "decode_failed",
    "too_large",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ],
  "markdown.close": [
    "not_found",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ],
  "markdown.listRecent": [
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ],
  "markdown.getCapabilities": [
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ],
  "markdown.onFileEvent": [],
  "markdown.readFile": [
    "not_found",
    "permission_denied",
    "decode_failed",
    "too_large",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ],
  "markdown.removeRecent": [
    "not_found",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ],
  "markdown.revealInFolder": [
    "not_found",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ],
  "markdown.revealRecentInFolder": [
    "not_found",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ],
  "markdown.openExternal": [
    "rejected",
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ],
} as const;

const pathKeys = new Set([
  "path",
  "originalPath",
  "filePath",
  "dir",
  "directory",
  "folder",
  "sourcePath",
  "absolutePath",
  "file_path",
]);

const span = { start: 0, end: 4 };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collectKeys(schema: unknown, found: string[]): void {
  if (Array.isArray(schema)) {
    for (const item of schema) {
      collectKeys(item, found);
    }
    return;
  }
  if (!isRecord(schema)) {
    return;
  }
  const properties = schema["properties"];
  if (isRecord(properties)) {
    for (const key of Object.keys(properties)) {
      found.push(key);
      collectKeys(properties[key], found);
    }
  }
  for (const keyword of ["items", "anyOf", "allOf", "oneOf"] as const) {
    if (keyword in schema) {
      collectKeys(schema[keyword], found);
    }
  }
}

function keysOf(schema: unknown): string[] {
  const found: string[] = [];
  collectKeys(schema, found);
  return found;
}

function assertClosedObjects(schema: unknown): void {
  if (Array.isArray(schema)) {
    for (const item of schema) {
      assertClosedObjects(item);
    }
    return;
  }
  if (!isRecord(schema)) {
    return;
  }
  if ("properties" in schema) {
    expect(schema["additionalProperties"]).toBe(false);
  }
  for (const keyword of [
    "properties",
    "items",
    "anyOf",
    "allOf",
    "oneOf",
  ] as const) {
    if (keyword in schema) {
      assertClosedObjects(schema[keyword]);
    }
  }
}

function opened(blocks: readonly unknown[] = []) {
  return {
    source: { kind: "file" as const, fileId: "file-1" },
    fileName: "note.md",
    title: "Note",
    truncated: false,
    links: [] as const,
    doc: {
      fileId: "file-1",
      revision: "rev-1",
      blockCount: blocks.length,
      outline: [],
      from: 0,
      blocks,
    },
  };
}

it("exports eleven exposed markdown channels and no writeFile", () => {
  expect(markdownIpc.map((descriptor) => descriptor.channel)).toEqual([
    "markdown.openFile",
    "markdown.openFileDropped",
    "markdown.close",
    "markdown.listRecent",
    "markdown.getCapabilities",
    "markdown.onFileEvent",
    "markdown.readFile",
    "markdown.removeRecent",
    "markdown.revealInFolder",
    "markdown.revealRecentInFolder",
    "markdown.openExternal",
  ]);
  expect(
    markdownIpc.some((descriptor) => descriptor.channel.includes("write")),
  ).toBe(false);
  for (const descriptor of markdownIpc) {
    expect(descriptor.expose).toBe(true);
    expect(descriptor.transport).toBe(transportByChannel[descriptor.channel]);
    if (descriptor.kind === "command") {
      expectTypeOf(descriptor).toExtend<IpcCommandDescriptor>();
      expect(descriptor.idempotent).toBe(
        idempotentByChannel[descriptor.channel],
      );
      continue;
    }
    expectTypeOf(descriptor).toExtend<IpcEventDescriptor>();
    expect("idempotent" in descriptor).toBe(false);
  }
});

it("pins snake_case errors and keeps handler_threw retryable", () => {
  for (const descriptor of markdownIpc) {
    expect(descriptor.errors.map((error) => error.code)).toEqual([
      ...errorsByChannel[descriptor.channel],
    ]);
    for (const error of descriptor.errors) {
      expect(error.code).toMatch(/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/);
      expect(error).not.toHaveProperty("message");
      expect(error).not.toHaveProperty("detail");
      expect(error.retryable).toBe(error.code === "handler_threw");
    }
  }
  expect(ipcTransportErrors.map((error) => error.code)).toEqual([
    "sender_rejected",
    "invalid_payload",
    "handler_threw",
  ]);
  expect(openMarkdownFile.errors.map((error) => error.code)).toContain(
    "cancelled",
  );
  expect(openMarkdownDropped.errors.map((error) => error.code)).not.toContain(
    "cancelled",
  );
});

it("AC-34 keeps path names out of open, recent, and file-event schemas", () => {
  const schemas = [
    openMarkdownFile.request,
    openMarkdownFile.response,
    openMarkdownDropped.request,
    openMarkdownDropped.response,
    listMarkdownRecent.request,
    listMarkdownRecent.response,
    onMarkdownFileEvent.payload,
    closeMarkdown.request,
    closeMarkdown.response,
    getMarkdownCapabilities.request,
    getMarkdownCapabilities.response,
    readMarkdownFile.request,
    readMarkdownFile.response,
    removeMarkdownRecent.request,
    removeMarkdownRecent.response,
    revealMarkdownInFolder.request,
    revealMarkdownInFolder.response,
    revealRecentMarkdownInFolder.request,
    revealRecentMarkdownInFolder.response,
    openMarkdownExternal.request,
    openMarkdownExternal.response,
  ];
  for (const schema of schemas) {
    expect(keysOf(schema).filter((name) => pathKeys.has(name))).toEqual([]);
    expect(JSON.stringify(schema)).not.toContain("absolutePath");
    assertClosedObjects(schema);
  }
});

it("AC-34 accepts an empty dialog body or a recentId and rejects a path", () => {
  expect(Value.Check(openMarkdownFile.request, {})).toBe(true);
  expect(Value.Check(openMarkdownFile.request, { recentId: "recent-1" })).toBe(
    true,
  );
  expect(Value.Check(openMarkdownFile.request, { dropped: true })).toBe(false);
  expect(Value.Check(openMarkdownFile.request, { path: "/tmp/note.md" })).toBe(
    false,
  );
  expect(
    Value.Check(openMarkdownFile.request, {
      recentId: "recent-1",
      filePath: "C:\\note.md",
    }),
  ).toBe(false);
  expect(
    Value.Check(openMarkdownFile.request, { recentId: "/tmp/note.md" }),
  ).toBe(false);
  expect(Value.Check(openMarkdownFile.request, { recentId: "a/b" })).toBe(
    false,
  );
});

it("accepts an empty dropped-file body and rejects a path", () => {
  expect(Value.Check(openMarkdownDropped.request, {})).toBe(true);
  expect(Value.Check(openMarkdownDropped.request, { dropped: true })).toBe(
    false,
  );
  expect(
    Value.Check(openMarkdownDropped.request, { path: "/tmp/note.md" }),
  ).toBe(false);
  expect(
    Value.Check(openMarkdownDropped.request, { filePath: "C:\\note.md" }),
  ).toBe(false);
});

it("accepts a document window and rejects a path on the open result", () => {
  const image = {
    t: "image" as const,
    image: { alt: "fig", destination: "./fig.png", assetId: null },
    src: span,
  };
  const paragraph = {
    t: "paragraph" as const,
    inline: [{ t: "text" as const, v: "hi", src: span }],
    src: span,
  };
  const quote = {
    t: "quote" as const,
    blocks: [paragraph],
    src: span,
  };
  expect(Value.Check(openMarkdownFile.response, opened())).toBe(true);
  expect(Value.Check(openMarkdownFile.response, opened([image]))).toBe(true);
  expect(Value.Check(openMarkdownFile.response, opened([quote]))).toBe(true);
  expect(
    Value.Check(
      openMarkdownFile.response,
      opened([{ ...quote, path: "/tmp" }]),
    ),
  ).toBe(false);
  expect(
    Value.Check(openMarkdownDropped.response, {
      ...opened(),
      source: { kind: "vault", vaultId: "vault-1", fileId: "file-1" },
      doc: { ...opened().doc, fileId: null },
    }),
  ).toBe(true);
  expect(
    Value.Check(openMarkdownFile.response, {
      ...opened(),
      path: "/tmp/note.md",
    }),
  ).toBe(false);
  expect(
    Value.Check(openMarkdownFile.response, {
      ...opened(),
      doc: { ...opened().doc, absolutePath: "/tmp/note.md" },
    }),
  ).toBe(false);
  expect(
    Value.Check(
      openMarkdownFile.response,
      opened([
        {
          ...image,
          image: { ...image.image, reason: "missing" },
        },
      ]),
    ),
  ).toBe(false);
  expect(
    Value.Check(
      openMarkdownFile.response,
      opened([
        {
          ...image,
          image: { ...image.image, assetId: "asset/../x" },
        },
      ]),
    ),
  ).toBe(false);
});

it("AC-34 accepts a recent row of names and rejects a path", () => {
  const row = {
    recentId: "recent-1",
    fileName: "note.md",
    folderName: "papers",
    missing: false,
  };
  expect(Value.Check(listMarkdownRecent.request, {})).toBe(true);
  expect(Value.Check(listMarkdownRecent.request, { path: "/tmp" })).toBe(false);
  expect(Value.Check(listMarkdownRecent.response, [])).toBe(true);
  expect(Value.Check(listMarkdownRecent.response, [row])).toBe(true);
  expect(
    Value.Check(listMarkdownRecent.response, [
      { ...row, path: "/tmp/note.md" },
    ]),
  ).toBe(false);
  expect(
    Value.Check(listMarkdownRecent.response, [
      { ...row, folder: "/tmp/papers" },
    ]),
  ).toBe(false);
  expect(
    Value.Check(listMarkdownRecent.response, [
      { ...row, fileName: "/tmp/note.md" },
    ]),
  ).toBe(false);
  expect(
    Value.Check(listMarkdownRecent.response, [{ ...row, folderName: "a\\b" }]),
  ).toBe(false);
  expect(
    Value.Check(listMarkdownRecent.response, [{ ...row, missing: true }]),
  ).toBe(true);
  expect(
    Value.Check(listMarkdownRecent.response, [
      {
        recentId: "recent-1",
        fileName: "note.md",
        folderName: "papers",
      },
    ]),
  ).toBe(false);
});

const externalLink = {
  kind: "external" as const,
  url: "https://example.com/a",
  raw: "https://example.com/a",
};

const inactiveReasons = [
  "relative",
  "wikilink",
  "unsupported_scheme",
  "anchor",
] as const;

it("accepts file name, title, truncated, and classified links on the open result", () => {
  expect(
    Value.Check(openMarkdownFile.response, { ...opened(), title: "" }),
  ).toBe(true);
  expect(
    Value.Check(openMarkdownFile.response, { ...opened(), truncated: true }),
  ).toBe(true);
  expect(
    Value.Check(openMarkdownFile.response, {
      ...opened(),
      links: [
        externalLink,
        {
          kind: "external",
          url: "http://example.com",
          raw: "http://example.com",
        },
        { kind: "external", url: "mailto:a@b.c", raw: "mailto:a@b.c" },
        ...inactiveReasons.map((reason) => ({
          kind: "inactive" as const,
          raw: "dest",
          reason,
        })),
      ],
    }),
  ).toBe(true);
  expect(
    Value.Check(openMarkdownFile.response, {
      source: opened().source,
      title: "Note",
      truncated: false,
      links: [],
      doc: opened().doc,
    }),
  ).toBe(false);
  expect(
    Value.Check(openMarkdownFile.response, {
      ...opened(),
      fileName: "a/b.md",
    }),
  ).toBe(false);
  expect(
    Value.Check(openMarkdownFile.response, {
      ...opened(),
      fileName: "a\\b.md",
    }),
  ).toBe(false);
  expect(
    Value.Check(openMarkdownFile.response, {
      ...opened(),
      links: [{ kind: "note", raw: "x" }],
    }),
  ).toBe(false);
  expect(
    Value.Check(openMarkdownFile.response, {
      ...opened(),
      links: [{ ...externalLink, reason: "relative" }],
    }),
  ).toBe(false);
  expect(
    Value.Check(openMarkdownFile.response, {
      ...opened(),
      links: [{ kind: "inactive", raw: "x", reason: "remote" }],
    }),
  ).toBe(false);
  expect(
    Value.Check(openMarkdownFile.response, {
      ...opened(),
      links: [{ kind: "inactive", raw: "x", reason: "anchor", url: "#h" }],
    }),
  ).toBe(false);
  expect(
    Value.Check(openMarkdownDropped.response, {
      ...opened(),
      links: [{ path: "/tmp/note.md" }],
    }),
  ).toBe(false);
});

it("AC-54 accepts canWrite false and rejects true or an extra field", () => {
  expect(Value.Check(getMarkdownCapabilities.request, {})).toBe(true);
  expect(
    Value.Check(getMarkdownCapabilities.response, { canWrite: false }),
  ).toBe(true);
  expect(
    Value.Check(getMarkdownCapabilities.response, { canWrite: true }),
  ).toBe(false);
  expect(
    Value.Check(getMarkdownCapabilities.response, {
      canWrite: false,
      path: "/tmp",
    }),
  ).toBe(false);
});

it("accepts a recent id on revealRecentInFolder and rejects a file id or a path", () => {
  expect(
    Value.Check(revealRecentMarkdownInFolder.request, { recentId: "recent-1" }),
  ).toBe(true);
  expect(Value.Check(revealRecentMarkdownInFolder.request, {})).toBe(false);
  expect(
    Value.Check(revealRecentMarkdownInFolder.request, { fileId: "file-1" }),
  ).toBe(false);
  expect(
    Value.Check(revealRecentMarkdownInFolder.request, {
      recentId: "recent-1",
      path: "/tmp/note.md",
    }),
  ).toBe(false);
  expect(
    Value.Check(revealRecentMarkdownInFolder.request, {
      recentId: "/tmp/note.md",
    }),
  ).toBe(false);
  expect(
    Value.Check(revealRecentMarkdownInFolder.request, { recentId: "a/b" }),
  ).toBe(false);
  expect(Value.Check(revealRecentMarkdownInFolder.response, {})).toBe(true);
  expect(
    Value.Check(revealRecentMarkdownInFolder.response, {
      path: "/tmp/note.md",
    }),
  ).toBe(false);
});

it("accepts a file id on close and an empty success body", () => {
  expect(Value.Check(closeMarkdown.request, { fileId: "file-1" })).toBe(true);
  expect(Value.Check(closeMarkdown.request, {})).toBe(false);
  expect(
    Value.Check(closeMarkdown.request, {
      fileId: "file-1",
      path: "/tmp/note.md",
    }),
  ).toBe(false);
  expect(Value.Check(closeMarkdown.request, { fileId: "/tmp/note.md" })).toBe(
    false,
  );
  expect(Value.Check(closeMarkdown.response, {})).toBe(true);
  expect(Value.Check(closeMarkdown.response, { path: "/tmp/note.md" })).toBe(
    false,
  );
});

it("AC-36 accepts modified, deleted, and renamed events and rejects a path", () => {
  expect(
    Value.Check(onMarkdownFileEvent.payload, {
      fileId: "file-1",
      change: "modified",
      revision: "rev-2",
    }),
  ).toBe(true);
  expect(
    Value.Check(onMarkdownFileEvent.payload, {
      fileId: "file-1",
      change: "deleted",
    }),
  ).toBe(true);
  expect(
    Value.Check(onMarkdownFileEvent.payload, {
      fileId: "file-1",
      change: "renamed",
    }),
  ).toBe(true);
  expect(
    Value.Check(onMarkdownFileEvent.payload, {
      fileId: "file-1",
      change: "created",
    }),
  ).toBe(false);
  expect(
    Value.Check(onMarkdownFileEvent.payload, {
      fileId: "file-1",
      change: "modified",
      path: "/tmp/note.md",
    }),
  ).toBe(false);
  expect(
    Value.Check(onMarkdownFileEvent.payload, {
      fileId: "/tmp/note.md",
      change: "deleted",
    }),
  ).toBe(false);
});

it("types the open result as a source plus a document window", () => {
  type Source = MarkdownOpenFileResult["source"];
  expectTypeOf<Source["kind"]>().toEqualTypeOf<MdSource["kind"]>();
  expectTypeOf<Source["fileId"]>().toEqualTypeOf<string>();
  type FileArm = Extract<Source, { kind: "file" }>;
  type FileHasVault = "vaultId" extends keyof FileArm ? true : false;
  expectTypeOf<FileHasVault>().toEqualTypeOf<false>();
  type VaultArm = Extract<Source, { kind: "vault" }>;
  expectTypeOf<VaultArm["vaultId"]>().toEqualTypeOf<string>();
  type OpenHasPath = "path" extends keyof MarkdownOpenFileResult ? true : false;
  expectTypeOf<OpenHasPath>().toEqualTypeOf<false>();

  type Doc = MarkdownOpenFileResult["doc"];
  expectTypeOf<Doc["fileId"]>().toEqualTypeOf<MdDocumentWindow["fileId"]>();
  expectTypeOf<Doc["revision"]>().toEqualTypeOf<MdDocumentWindow["revision"]>();
  expectTypeOf<Doc["blockCount"]>().toEqualTypeOf<
    MdDocumentWindow["blockCount"]
  >();
  expectTypeOf<Doc["from"]>().toEqualTypeOf<MdDocumentWindow["from"]>();
  type DocHasPath = "path" extends keyof Doc ? true : false;
  type DocHasLinks = "links" extends keyof Doc ? true : false;
  expectTypeOf<DocHasPath>().toEqualTypeOf<false>();
  expectTypeOf<DocHasLinks>().toEqualTypeOf<false>();

  type EventPayload = Static<(typeof onMarkdownFileEvent)["payload"]>;
  expectTypeOf<EventPayload["fileId"]>().toEqualTypeOf<MdFileEvent["fileId"]>();
  expectTypeOf<EventPayload["change"]>().toEqualTypeOf<MdFileEvent["change"]>();
  expectTypeOf<EventPayload["revision"]>().toEqualTypeOf<
    MdFileEvent["revision"]
  >();
  type EventHasPath = "path" extends keyof EventPayload ? true : false;
  expectTypeOf<EventHasPath>().toEqualTypeOf<false>();

  type ResolvedFromModule = import("../src/markdown.js").ResolvedLink;
  type ResolvedFromPackage = import("@oi/contracts").ResolvedLink;
  expectTypeOf<ResolvedFromModule>().toEqualTypeOf<ResolvedLink>();
  expectTypeOf<ResolvedFromPackage>().toEqualTypeOf<ResolvedLink>();
  type External = Extract<ResolvedLink, { kind: "external" }>;
  type Inactive = Extract<ResolvedLink, { kind: "inactive" }>;
  expectTypeOf<External["url"]>().toEqualTypeOf<string>();
  expectTypeOf<External["raw"]>().toEqualTypeOf<string>();
  expectTypeOf<Inactive["reason"]>().toEqualTypeOf<
    "relative" | "wikilink" | "unsupported_scheme" | "anchor"
  >();
  type OpenLink = MarkdownOpenFileResult["links"][number];
  expectTypeOf<OpenLink["kind"]>().toEqualTypeOf<ResolvedLink["kind"]>();
  type OpenExternal = Extract<OpenLink, { kind: "external" }>;
  type OpenInactive = Extract<OpenLink, { kind: "inactive" }>;
  expectTypeOf<OpenExternal["url"]>().toEqualTypeOf<string>();
  expectTypeOf<OpenExternal["raw"]>().toEqualTypeOf<string>();
  expectTypeOf<OpenInactive["reason"]>().toEqualTypeOf<
    "relative" | "wikilink" | "unsupported_scheme" | "anchor"
  >();
  expectTypeOf<MarkdownOpenFileResult["fileName"]>().toEqualTypeOf<string>();
  expectTypeOf<MarkdownOpenFileResult["title"]>().toEqualTypeOf<string>();
  expectTypeOf<MarkdownOpenFileResult["truncated"]>().toEqualTypeOf<boolean>();
});

it("derives command types from the descriptors", () => {
  expectTypeOf<MarkdownChannel>().toEqualTypeOf<
    | "markdown.openFile"
    | "markdown.openFileDropped"
    | "markdown.close"
    | "markdown.listRecent"
    | "markdown.getCapabilities"
    | "markdown.onFileEvent"
    | "markdown.readFile"
    | "markdown.removeRecent"
    | "markdown.revealInFolder"
    | "markdown.revealRecentInFolder"
    | "markdown.openExternal"
  >();
  expectTypeOf<Parameters<MarkdownCommands["openFile"]>>().toEqualTypeOf<
    [input: { recentId?: string }]
  >();
  expectTypeOf<
    Parameters<MarkdownCommands["openFileDropped"]>["length"]
  >().toEqualTypeOf<1>();
  expectTypeOf<Parameters<MarkdownCommands["close"]>>().toEqualTypeOf<
    [input: { fileId: string }]
  >();
  expectTypeOf<
    Parameters<MarkdownCommands["listRecent"]>["length"]
  >().toEqualTypeOf<1>();
  expectTypeOf<
    Parameters<MarkdownCommands["getCapabilities"]>["length"]
  >().toEqualTypeOf<1>();
  type Opened = Awaited<ReturnType<MarkdownCommands["openFile"]>>;
  expectTypeOf<Opened>().toExtend<{ ok: boolean }>();
  type ReadSource = Parameters<MarkdownCommands["readFile"]>[0]["source"];
  expectTypeOf<ReadSource>().toEqualTypeOf<MarkdownOpenFileResult["source"]>();
  expectTypeOf<Parameters<MarkdownCommands["removeRecent"]>>().toEqualTypeOf<
    [input: { recentId: string }]
  >();
  expectTypeOf<Parameters<MarkdownCommands["revealInFolder"]>>().toEqualTypeOf<
    [input: { fileId: string }]
  >();
  expectTypeOf<
    Parameters<MarkdownCommands["revealRecentInFolder"]>
  >().toEqualTypeOf<[input: { recentId: string }]>();
  expectTypeOf<Parameters<MarkdownCommands["openExternal"]>>().toEqualTypeOf<
    [input: { url: string }]
  >();
  type ReadResult = Awaited<ReturnType<MarkdownCommands["readFile"]>>;
  expectTypeOf<ReadResult>().toExtend<{ ok: boolean }>();
  type WriteCommand = "writeFile" extends keyof MarkdownCommands ? true : false;
  expectTypeOf<WriteCommand>().toEqualTypeOf<false>();
  type PackageRead = typeof import("@oi/contracts").readMarkdownFile.channel;
  expectTypeOf<PackageRead>().toEqualTypeOf<"markdown.readFile">();
  type PackageRemove =
    typeof import("@oi/contracts").removeMarkdownRecent.channel;
  expectTypeOf<PackageRemove>().toEqualTypeOf<"markdown.removeRecent">();
  type PackageReveal =
    typeof import("@oi/contracts").revealMarkdownInFolder.channel;
  expectTypeOf<PackageReveal>().toEqualTypeOf<"markdown.revealInFolder">();
  type PackageRevealRecent =
    typeof import("@oi/contracts").revealRecentMarkdownInFolder.channel;
  expectTypeOf<PackageRevealRecent>().toEqualTypeOf<"markdown.revealRecentInFolder">();
  type PackageExternal =
    typeof import("@oi/contracts").openMarkdownExternal.channel;
  expectTypeOf<PackageExternal>().toEqualTypeOf<"markdown.openExternal">();
});
