export type SingleFilePathDecision =
  | { readonly status: "inside"; readonly relativePath: string }
  | { readonly status: "outside_vault" | "remote_blocked" | "unsupported" };

type RelativePath =
  | { readonly kind: "inside"; readonly relativePath: string }
  | { readonly kind: "escape" }
  | { readonly kind: "empty" };

/**
 * 根是这次打开的文件所在目录。
 * `../`、绝对路径、真实路径落在根外，都是 outside_vault。
 * 绝对路径即使字面落在根下也不读取。
 */
export function classifySingleFileImage(input: {
  readonly root: string;
  readonly destination: string;
  readonly realPath?: string;
}): SingleFilePathDecision {
  const decoded = decodePath(input.destination);
  if (decoded === null) {
    return { status: "unsupported" };
  }
  if (input.realPath === undefined) {
    return classifyDecoded(input.root, decoded);
  }
  return classifyDecoded(input.root, decoded, input.realPath);
}

/** 绝对文件系统路径与 file: 不进入 seam。远程 URL 原样保留。 */
export function sealVisibleText(value: string): string {
  if (isFileScheme(value) || isFilesystemAbsolute(value)) {
    return "";
  }
  return value;
}

function classifyDecoded(
  root: string,
  destination: string,
  realPath?: string,
): SingleFilePathDecision {
  if (destination.length === 0) {
    return { status: "unsupported" };
  }
  if (isRemote(destination)) {
    return { status: "remote_blocked" };
  }
  if (isFileScheme(destination) || isFilesystemAbsolute(destination)) {
    return { status: "outside_vault" };
  }
  if (isOtherScheme(destination)) {
    return { status: "unsupported" };
  }
  const relative = relativeInside(destination);
  if (relative.kind === "escape") {
    return { status: "outside_vault" };
  }
  if (relative.kind === "empty") {
    return { status: "unsupported" };
  }
  if (realPath !== undefined && !realPathInside(root, realPath)) {
    return { status: "outside_vault" };
  }
  return { status: "inside", relativePath: relative.relativePath };
}

function decodePath(value: string): string | null {
  if (!value.includes("%")) {
    return value;
  }
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function isRemote(value: string): boolean {
  return /^https?:\/\//i.test(value) || value.startsWith("//");
}

function isFileScheme(value: string): boolean {
  return value.toLowerCase().startsWith("file:");
}

function isOtherScheme(value: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value) && !/^[a-zA-Z]:/.test(value);
}

function isFilesystemAbsolute(value: string): boolean {
  if (value.startsWith("/") || value.startsWith("\\")) {
    return true;
  }
  return /^[A-Za-z]:/.test(value);
}

function relativeInside(destination: string): RelativePath {
  const parts: string[] = [];
  for (const part of destination.replaceAll("\\", "/").split("/")) {
    if (part.length === 0 || part === ".") {
      continue;
    }
    if (part === "..") {
      if (parts.length === 0) {
        return { kind: "escape" };
      }
      parts.pop();
      continue;
    }
    parts.push(part);
  }
  const relativePath = parts.join("/");
  if (relativePath.length === 0) {
    return { kind: "empty" };
  }
  return { kind: "inside", relativePath };
}

function realPathInside(root: string, realPath: string): boolean {
  const rootKey = canonical(root);
  const realKey = canonical(realPath);
  if (rootKey.length === 0 || realKey.length === 0 || realKey === rootKey) {
    return false;
  }
  const prefix = rootKey.endsWith("/") ? rootKey : `${rootKey}/`;
  return realKey.startsWith(prefix);
}

function canonical(path: string): string {
  const slash = path.replaceAll("\\", "/");
  const absolute = slash.startsWith("/");
  const parts: string[] = [];
  for (const part of slash.split("/")) {
    if (part.length === 0 || part === ".") {
      continue;
    }
    if (part === "..") {
      const parent = parts[parts.length - 1];
      if (parent !== undefined && parent !== "..") {
        parts.pop();
        continue;
      }
      if (!absolute) {
        parts.push("..");
      }
      continue;
    }
    parts.push(part);
  }
  const body = parts.join("/");
  if (absolute) {
    return `/${body}`;
  }
  return body;
}
