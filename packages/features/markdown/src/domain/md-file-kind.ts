/**
 * D-06 未决。未决前只认字面 `.md`，`.markdown` 与 `.MD` 都不是。
 */
export function markdownKind(fileName: string): "md" | "not_markdown" {
  if (fileName.endsWith(".md")) {
    return "md";
  }
  return "not_markdown";
}

export function baseName(path: string): string {
  const normalized = path.replaceAll("\\", "/");
  const slash = normalized.lastIndexOf("/");
  if (slash === -1) {
    return normalized;
  }
  return normalized.slice(slash + 1);
}

/**
 * 最近列表只给文件夹名。父目录没有可显示的名字时用固定词，避免把 `/` 或盘符送出 seam。
 */
export function parentBaseName(path: string): string {
  const parent = parentDirectory(path);
  const name = baseName(parent);
  if (name.length > 0 && !/[/\\:]/.test(name)) {
    return name;
  }
  return "folder";
}

/**
 * 读者给出的 id 若含分隔符、盘符，或是路径的一段，就换成与路径无关的短 id。
 */
export function sealFileId(candidate: string, absolutePath: string): string {
  if (isSealed(candidate, absolutePath)) {
    return candidate;
  }
  return hashedId(absolutePath);
}

function parentDirectory(path: string): string {
  const normalized = path.replaceAll("\\", "/");
  const slash = normalized.lastIndexOf("/");
  if (slash <= 0) {
    return slash === 0 ? "/" : "";
  }
  return normalized.slice(0, slash);
}

function isSealed(candidate: string, absolutePath: string): boolean {
  if (candidate.length === 0 || /[/\\:]/.test(candidate)) {
    return false;
  }
  if (candidate === absolutePath) {
    return false;
  }
  return !absolutePath.includes(candidate);
}

function hashedId(value: string): string {
  let hash = 5381;
  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(hash, 33) ^ value.charCodeAt(index);
  }
  return `f${(hash >>> 0).toString(16)}`;
}
