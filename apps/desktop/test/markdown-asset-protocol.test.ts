import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { openAppStorage } from "@oi/platform-node";
import { expect, it } from "vitest";

import type { MarkdownAssetRecord } from "../src/main/markdown-asset-protocol.js";
import {
  createMarkdownHost,
  markdownMigrationSources,
} from "../src/main/markdown-wiring.js";
import {
  respondToReadingAsset,
  type ReadingAssetPort,
} from "../src/main/reading-asset-protocol.js";

const ASSET = "img1";
const CODES = [
  "not_found",
  "sender_rejected",
  "rejected",
  "invalid_payload",
  "handler_threw",
  "not_pdf",
  "storage.invalid_path",
];

it("returns 200 for png, jpeg, gif, and webp on GET and HEAD", async () => {
  await withTree(async ({ root }) => {
    const samples = [
      ["fig.png", "image/png", pngBytes()],
      ["shot.PNG", "image/png", pngBytes()],
      ["photo.jpg", "image/jpeg", jpegBytes()],
      ["photo.JPEG", "image/jpeg", jpegBytes()],
      ["anim.gif", "image/gif", gif89Bytes()],
      ["old.GIF", "image/gif", gif87Bytes()],
      ["still.webp", "image/webp", webpBytes()],
      ["nested/fig.webp", "image/webp", webpBytes()],
    ] as const;
    for (const [name, type, bytes] of samples) {
      const record = place(root, name, bytes);
      const get = respondToReadingAsset(
        assetUrl(),
        "GET",
        missPdf(),
        only(record),
      );
      const head = respondToReadingAsset(
        assetUrl(),
        "HEAD",
        missPdf(),
        only(record),
      );
      await expectImage(get, type, bytes, [root]);
      await expectHead(head, type, [root]);
    }
  });
});

it("returns 404 for svg, a disguised svg, and extension or magic mismatches", async () => {
  await withTree(async ({ root }) => {
    const samples = [
      ["fig.svg", svgBytes()],
      ["fig.png", svgBytes()],
      ["fig.svg", pngBytes()],
      ["fig.png", jpegBytes()],
      ["fig.jpg", pngBytes()],
      ["fig.webp", aviBytes()],
      ["fig.gif", Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39])],
      ["fig.pdf", pdfBytes()],
      ["fig.html", textBytes("<html></html>")],
      ["fig.js", textBytes("alert(1)")],
      ["page.png", textBytes("<html></html>")],
      ["code.png", textBytes("alert(1)")],
      ["short.png", pngBytes().subarray(0, 7)],
    ] as const;
    for (const [name, bytes] of samples) {
      const record = place(root, name, bytes);
      const response = respondToReadingAsset(
        assetUrl(),
        "GET",
        missPdf(),
        only(record),
      );
      await expectEmpty(response, 404, [
        root,
        "<svg",
        "<html",
        "alert",
        "%PDF",
      ]);
      expect(response.headers.get("content-type")).toBe(
        "text/plain; charset=utf-8",
      );
    }
  });
});

it("returns 404 when a symlink or a stored path leaves the root", async () => {
  await withTree(async ({ root, outside }) => {
    const target = path.join(outside, "secret.png");
    writeFileSync(target, pngBytes());
    const link = path.join(root, "fig.png");
    symlinkSync(target, link);
    const linked = respondToReadingAsset(
      assetUrl(),
      "GET",
      missPdf(),
      only({ root, filePath: link }),
    );
    const escaped = path.join(root, "..", path.basename(outside), "secret.png");
    const traversed = respondToReadingAsset(
      assetUrl(),
      "GET",
      missPdf(),
      only({ root, filePath: escaped }),
    );
    await expectEmpty(linked, 404, [root, outside]);
    await expectEmpty(traversed, 404, [root, outside]);
  });
});

it("returns 404 when the file sits beside the root, is missing, or is a directory", async () => {
  await withTree(async ({ root }) => {
    const evil = path.join(path.dirname(root), `${path.basename(root)}-evil`);
    mkdirSync(evil);
    try {
      const beside = path.join(evil, "fig.png");
      writeFileSync(beside, pngBytes());
      const outside = respondToReadingAsset(
        assetUrl(),
        "GET",
        missPdf(),
        only({ root, filePath: beside }),
      );
      const missing = respondToReadingAsset(
        assetUrl(),
        "GET",
        missPdf(),
        only({ root, filePath: path.join(root, "gone.png") }),
      );
      const directory = path.join(root, "dir.png");
      mkdirSync(directory);
      const folder = respondToReadingAsset(
        assetUrl(),
        "GET",
        missPdf(),
        only({ root, filePath: directory }),
      );
      await expectEmpty(outside, 404, [root, evil]);
      await expectEmpty(missing, 404, [root]);
      await expectEmpty(folder, 404, [root]);
    } finally {
      rmSync(evil, { recursive: true, force: true });
    }
  });
});

it("returns 404 for an unknown id, dotdot, and percent-encoded dotdot", async () => {
  const unknown = respondToReadingAsset(
    assetUrl(),
    "GET",
    () => undefined,
    () => undefined,
  );
  await expectEmpty(unknown, 404, []);
  const urls = [
    "oi-asset://asset/../secret",
    "oi-asset://asset/%2e%2e",
    "oi-asset://asset/%2E%2E",
    "oi-asset://asset/img1/extra",
    "oi-asset://asset/img1?x=1",
  ];
  for (const requestUrl of urls) {
    const response = respondToReadingAsset(requestUrl, "GET", boom, boom);
    expect(response.status).toBe(404);
    await expectEmpty(response, 404, ["secret"]);
  }
});

it("returns 405 before either asset port is consulted", async () => {
  const rejected = respondToReadingAsset(assetUrl(), "POST", boom, boom);
  await expectEmpty(rejected, 405, []);
  expect(respondToReadingAsset(assetUrl(), "PUT", boom, boom).status).toBe(405);
});

it("does not serve pdf, and the pdf port does not serve png", async () => {
  await withTree(async ({ root }) => {
    const pdf = place(root, "source.pdf", pdfBytes());
    const png = place(root, "fig.png", pngBytes());
    const fromMarkdown = respondToReadingAsset(
      assetUrl(),
      "GET",
      missPdf(),
      only(pdf),
    );
    const fromPdf = respondToReadingAsset(
      assetUrl(),
      "GET",
      () => png.filePath,
    );
    await expectEmpty(fromMarkdown, 404, [root, "%PDF"]);
    await expectEmpty(fromPdf, 404, [root]);
    expect(fromMarkdown.headers.get("content-type")).not.toBe(
      "application/pdf",
    );
    expect(fromPdf.headers.get("content-type")).not.toBe("image/png");
  });
});

it("reads an image registered by markdown wiring until closeHost", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-md-wire-"));
  const dataRoot = path.join(root, "data");
  const note = path.join(root, "notes", "paper.md");
  mkdirSync(path.dirname(note), { recursive: true });
  writeFileSync(note, "![图](fig.png)\n");
  writeFileSync(path.join(root, "notes", "fig.png"), pngBytes());
  const storage = openAppStorage({
    dataRoot,
    clock: { nowMs: () => Date.now() },
    migrations: markdownMigrationSources(),
  });
  expect(storage.ok).toBe(true);
  if (!storage.ok) {
    rmSync(root, { recursive: true, force: true });
    return;
  }
  const host = createMarkdownHost(storage.value, {
    maxBytes: 1024,
    debounceMs: 20,
  });
  try {
    const opened = await host.openFile({ kind: "dropped", path: note });
    expect(opened.ok).toBe(true);
    if (!opened.ok) {
      return;
    }
    const assetId = opened.value.images[0]?.assetId ?? undefined;
    expect(typeof assetId).toBe("string");
    if (assetId === undefined) {
      return;
    }
    expect(
      host.lookupAsset(assetId)?.filePath.endsWith(`${path.sep}fig.png`),
    ).toBe(true);
    const response = respondToReadingAsset(
      `oi-asset://asset/${assetId}`,
      "GET",
      () => undefined,
      host.lookupAsset,
    );
    await expectImage(response, "image/png", pngBytes(), [root]);
    const head = respondToReadingAsset(
      `oi-asset://asset/${assetId}`,
      "HEAD",
      () => undefined,
      host.lookupAsset,
    );
    await expectHead(head, "image/png", [root]);
    expect(JSON.stringify(opened)).not.toContain(root);
    host.closeHost();
    expect(host.lookupAsset(assetId)).toBeUndefined();
    const gone = respondToReadingAsset(
      `oi-asset://asset/${assetId}`,
      "GET",
      () => undefined,
      host.lookupAsset,
    );
    await expectEmpty(gone, 404, [root]);
  } finally {
    host.closeHost();
    storage.value.close();
    rmSync(root, { recursive: true, force: true });
  }
});

function boom(): never {
  throw new Error("port");
}

function assetUrl(): string {
  return `oi-asset://asset/${ASSET}`;
}

function missPdf(): ReadingAssetPort {
  return () => undefined;
}

function only(record: MarkdownAssetRecord) {
  return (assetId: string) => (assetId === ASSET ? record : undefined);
}

function place(
  root: string,
  name: string,
  bytes: Uint8Array,
): MarkdownAssetRecord {
  const filePath = path.join(root, name);
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, bytes);
  return { root, filePath };
}

function pngBytes(): Uint8Array {
  return Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
  ]);
}

function jpegBytes(): Uint8Array {
  return Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
}

function gif89Bytes(): Uint8Array {
  return Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00]);
}

function gif87Bytes(): Uint8Array {
  return Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x37, 0x61, 0x01, 0x00]);
}

function webpBytes(): Uint8Array {
  return Uint8Array.from([
    0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    0x56, 0x50,
  ]);
}

function aviBytes(): Uint8Array {
  return Uint8Array.from([
    0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x41, 0x56, 0x49, 0x20,
  ]);
}

function svgBytes(): Uint8Array {
  return textBytes('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
}

function pdfBytes(): Uint8Array {
  return textBytes("%PDF-1.4\n");
}

function textBytes(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

async function withTree(
  run: (dirs: {
    readonly root: string;
    readonly outside: string;
  }) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-md-img-"));
  const outside = mkdtempSync(path.join(tmpdir(), "oitest-md-out-"));
  try {
    await run({ root, outside });
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
}

async function expectImage(
  response: Response,
  contentType: string,
  bytes: Uint8Array,
  secrets: readonly string[],
): Promise<void> {
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe(contentType);
  expect(response.headers.get("location")).toBeNull();
  expect(response.headers.get("accept-ranges")).toBeNull();
  expectCommon(response, secrets);
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
}

async function expectHead(
  response: Response,
  contentType: string,
  secrets: readonly string[],
): Promise<void> {
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe(contentType);
  expect(response.headers.get("location")).toBeNull();
  expectCommon(response, secrets);
  expect(new Uint8Array(await response.arrayBuffer()).byteLength).toBe(0);
}

async function expectEmpty(
  response: Response,
  status: number,
  secrets: readonly string[],
): Promise<void> {
  expect(response.status).toBe(status);
  expect(response.headers.get("content-type")).toBe(
    "text/plain; charset=utf-8",
  );
  expect(response.headers.get("location")).toBeNull();
  expect(response.headers.get("accept-ranges")).toBeNull();
  expect(response.headers.get("content-security-policy")).toBeNull();
  expectCommon(response, secrets);
  const body = new Uint8Array(await response.arrayBuffer());
  expect(body.byteLength).toBe(0);
  expect(leaks(new TextDecoder().decode(body), secrets)).toEqual([]);
}

function expectCommon(response: Response, secrets: readonly string[]): void {
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  const origin = response.headers.get("access-control-allow-origin");
  expect(origin).toBe("oi-app://app");
  expect(origin?.includes("*")).toBe(false);
  expect(leaks(headerText(response), secrets)).toEqual([]);
}

function headerText(response: Response): string {
  return [...response.headers.entries()]
    .map(([name, value]) => `${name}: ${value}`)
    .join("\n");
}

function leaks(text: string, secrets: readonly string[]): string[] {
  const hits = CODES.filter((code) => text.includes(code));
  for (const secret of secrets) {
    if (text.includes(secret)) {
      hits.push(secret);
    }
  }
  return hits;
}
