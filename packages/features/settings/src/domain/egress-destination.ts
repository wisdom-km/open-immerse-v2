export type HostClass = "loopback" | "trusted" | "remote";

export type AcceptedBaseUrl = Readonly<{
  href: string;
  hostname: string;
}>;

type WhatwgUrl = {
  readonly protocol: string;
  readonly username: string;
  readonly password: string;
  readonly hostname: string;
  readonly search: string;
  readonly hash: string;
};

type UrlConstructor = new (input: string) => WhatwgUrl;

export function classifyDestinationHost(
  host: string,
  trustedHosts: readonly string[],
): HostClass {
  if (isLoopbackHost(host)) {
    return "loopback";
  }
  if (trustedHosts.some((item) => sameHost(item, host))) {
    return "trusted";
  }
  return "remote";
}

export function isLoopbackHost(host: string): boolean {
  const normalized = normalizeHost(host);
  if (normalized === "localhost" || normalized === "::1") {
    return true;
  }
  return isIpv4Loopback(normalized);
}

export function hostAllowed(
  host: string,
  allowedHosts: readonly string[],
): boolean {
  return allowedHosts.some((item) => sameHost(item, host));
}

export function sameHost(left: string, right: string): boolean {
  return normalizeHost(left) === normalizeHost(right);
}

export function acceptServiceBaseUrl(
  baseUrl: string,
): AcceptedBaseUrl | undefined {
  if (baseUrl.includes("\\")) {
    return undefined;
  }
  const parsed = parseWhatwgUrl(baseUrl.trim());
  if (parsed === undefined) {
    return undefined;
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    return undefined;
  }
  if (parsed.search.length > 0 || parsed.hash.length > 0) {
    return undefined;
  }
  const hostname = stripBrackets(parsed.hostname);
  if (hostname.length === 0) {
    return undefined;
  }
  if (parsed.protocol === "https:") {
    return { href: baseUrl, hostname };
  }
  if (parsed.protocol === "http:" && isLoopbackHost(hostname)) {
    return { href: baseUrl, hostname };
  }
  return undefined;
}

export function hostFromBaseUrl(baseUrl: string): string | undefined {
  return acceptServiceBaseUrl(baseUrl)?.hostname;
}

function parseWhatwgUrl(input: string): WhatwgUrl | undefined {
  const ctor = urlConstructor();
  if (ctor === undefined || input.length === 0) {
    return undefined;
  }
  try {
    return new ctor(input);
  } catch {
    return undefined;
  }
}

function urlConstructor(): UrlConstructor | undefined {
  const value = (globalThis as { URL?: UrlConstructor }).URL;
  return typeof value === "function" ? value : undefined;
}

function stripBrackets(hostname: string): string {
  if (
    hostname.startsWith("[") &&
    hostname.endsWith("]") &&
    hostname.length > 2
  ) {
    return hostname.slice(1, -1);
  }
  return hostname;
}

function normalizeHost(host: string): string {
  return stripBrackets(host.trim().toLowerCase());
}

function isIpv4Loopback(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4 || parts[0] !== "127") {
    return false;
  }
  return parts.every(isOctet);
}

function isOctet(part: string): boolean {
  if (!/^\d{1,3}$/.test(part)) {
    return false;
  }
  const value = Number(part);
  return value >= 0 && value <= 255;
}
