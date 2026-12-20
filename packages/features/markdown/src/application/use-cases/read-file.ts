import type { MdDocumentWindow, MdSource, ResolvedLink } from "@oi/contracts";
import { parseAssetId } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { rewriteEmbedImages } from "../../domain/embed-image.js";
import {
  applyImageBindings,
  imageDestinations,
  type ImageBinding,
} from "../../domain/image-ref-extract.js";
import { collectResolvedLinks } from "../../domain/link-scheme.js";
import {
  mdFileFailure,
  type MdFileFailure,
} from "../../domain/md-file-failure.js";
import { baseName, sealFileId } from "../../domain/md-file-kind.js";
import { renderMarkdown } from "../../domain/render-markdown.js";
import {
  countAtxHeadings,
  overHeadingBudget,
} from "../../domain/render-budget.js";
import { classifySingleFileImage } from "../../domain/single-file-root-policy.js";
import { takeWithinBytes } from "../../domain/vault-limits.js";
import type { OpenSessions } from "../open-sessions.js";
import type { AssetRegistrar } from "../ports/asset-registrar.js";
import type { MdFileReader } from "../ports/md-file-reader.js";
import type { MdReadSignal } from "../ports/md-read-signal.js";

export type ReadFileDeps = {
  readonly reader: MdFileReader;
  readonly assets: AssetRegistrar;
  readonly sessions: OpenSessions;
  readonly maxBytes: number;
  readonly maxHeadings?: number;
  readonly signal: MdReadSignal;
};

export type ReadFileInput = {
  readonly source: MdSource;
};

export type LoadedMarkdown = {
  readonly fileId: string;
  readonly doc: MdDocumentWindow;
  readonly fileName: string;
  readonly title: string;
  readonly truncated: boolean;
  readonly links: readonly ResolvedLink[];
  readonly images: readonly ImageBinding[];
};

export type ReadFile = (
  input: ReadFileInput,
) => Promise<Result<LoadedMarkdown, MdFileFailure>>;

export function createReadFile(deps: ReadFileDeps): ReadFile {
  return (input) => readFile(deps, input);
}

async function readFile(
  deps: ReadFileDeps,
  input: ReadFileInput,
): Promise<Result<LoadedMarkdown, MdFileFailure>> {
  if (input.source.kind !== "file") {
    return { ok: false, error: mdFileFailure("not_found") };
  }
  const live = deps.sessions.lookup(input.source.fileId);
  if (live === undefined) {
    return { ok: false, error: mdFileFailure("not_found") };
  }
  const loaded = await readMarkdownPath(deps, live.path);
  if (!loaded.ok) {
    return loaded;
  }
  live.revision = loaded.value.doc.revision;
  return loaded;
}

export async function readMarkdownPath(
  deps: ReadFileDeps,
  path: string,
): Promise<Result<LoadedMarkdown, MdFileFailure>> {
  if (deps.signal.aborted) {
    return { ok: false, error: mdFileFailure("cancelled") };
  }
  const snapshot = await deps.reader.readText(path, deps.signal);
  if (!snapshot.ok) {
    return snapshot;
  }
  const limited = takeWithinBytes(snapshot.value.text, deps.maxBytes);
  const truncated =
    limited.truncated || snapshot.value.byteLength > deps.maxBytes;
  if (headingBudgetExceeded(deps.maxHeadings, limited.text, undefined)) {
    return { ok: false, error: mdFileFailure("too_large") };
  }
  const rendered = renderMarkdown(limited.text, "note");
  if (
    headingBudgetExceeded(
      deps.maxHeadings,
      limited.text,
      rendered.headings.length,
    )
  ) {
    return { ok: false, error: mdFileFailure("too_large") };
  }
  const fileId = sealFileId(snapshot.value.fileId, path);
  const identified = rewriteEmbedImages({ ...rendered, fileId, truncated });
  const links = collectResolvedLinks(identified);
  const destinations = imageDestinations(identified);
  const images = await bindDestinations(
    deps,
    snapshot.value.root,
    destinations,
  );
  if (!images.ok) {
    return images;
  }
  const bound = applyImageBindings(identified, images.value);
  return {
    ok: true,
    value: {
      fileId,
      doc: toWindow(bound),
      fileName: baseName(path),
      title: bound.title,
      truncated: bound.truncated,
      links,
      images: images.value,
    },
  };
}

async function bindDestinations(
  deps: ReadFileDeps,
  root: string,
  destinations: readonly string[],
): Promise<Result<readonly ImageBinding[], MdFileFailure>> {
  const images: ImageBinding[] = [];
  for (const destination of destinations) {
    if (deps.signal.aborted) {
      return { ok: false, error: mdFileFailure("cancelled") };
    }
    const bound = await bindDestination(deps, root, destination);
    if (!bound.ok) {
      return bound;
    }
    images.push(bound.value);
  }
  return { ok: true, value: images };
}

async function bindDestination(
  deps: ReadFileDeps,
  root: string,
  destination: string,
): Promise<Result<ImageBinding, MdFileFailure>> {
  const lexical = classifySingleFileImage({ root, destination });
  if (lexical.status !== "inside") {
    return { ok: true, value: { status: lexical.status, assetId: null } };
  }
  const resolved = await deps.reader.resolveImage(
    root,
    lexical.relativePath,
    deps.signal,
  );
  if (!resolved.ok) {
    return missingUnlessCancelled(resolved);
  }
  const verified = classifySingleFileImage({
    root,
    destination,
    realPath: resolved.value.realPath,
  });
  if (verified.status !== "inside") {
    return { ok: true, value: { status: verified.status, assetId: null } };
  }
  return registerImage(deps, root, resolved.value.realPath);
}

function missingUnlessCancelled(failed: {
  readonly ok: false;
  readonly error: MdFileFailure;
}): Result<ImageBinding, MdFileFailure> {
  if (failed.error.code === "cancelled") {
    return failed;
  }
  return { ok: true, value: { status: "missing", assetId: null } };
}

async function registerImage(
  deps: ReadFileDeps,
  root: string,
  realPath: string,
): Promise<Result<ImageBinding, MdFileFailure>> {
  const registered = await deps.assets.register(
    { root, realPath },
    deps.signal,
  );
  if (!registered.ok) {
    return missingUnlessCancelled(registered);
  }
  const parsed = parseAssetId(registered.value.assetId);
  if (!parsed.ok) {
    return { ok: true, value: { status: "missing", assetId: null } };
  }
  return {
    ok: true,
    value: { status: "registered", assetId: parsed.value },
  };
}

function headingBudgetExceeded(
  maxHeadings: number | undefined,
  text: string,
  parsedHeadings: number | undefined,
): boolean {
  if (maxHeadings === undefined) {
    return false;
  }
  if (parsedHeadings === undefined) {
    return overHeadingBudget(countAtxHeadings(text), maxHeadings);
  }
  return overHeadingBudget(parsedHeadings, maxHeadings);
}

function toWindow(doc: {
  readonly fileId: string | null;
  readonly revision: string;
  readonly headings: MdDocumentWindow["outline"];
  readonly blocks: MdDocumentWindow["blocks"];
}): MdDocumentWindow {
  return {
    fileId: doc.fileId,
    revision: doc.revision,
    blockCount: doc.blocks.length,
    outline: doc.headings,
    from: 0,
    blocks: doc.blocks,
  };
}
