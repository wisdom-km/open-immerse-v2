import type { ResolvedLink } from "@oi/contracts";

/**
 * 用 destination 在 seam 已给出的 links 里查找。
 * 不解析协议。查不到时返回 undefined，调用方按只显示处理。
 */
export function resolveLink(
  destination: string,
  links: readonly ResolvedLink[],
): ResolvedLink | undefined {
  return links.find((link) => link.raw === destination);
}
