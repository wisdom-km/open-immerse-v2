export type HostClass = "loopback" | "trusted" | "remote";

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

export function hostFromBaseUrl(baseUrl: string): string | undefined {
  const trimmed = baseUrl.trim();
  const scheme = trimmed.indexOf("://");
  const rest = scheme === -1 ? trimmed : trimmed.slice(scheme + 3);
  if (rest.length === 0) {
    return undefined;
  }
  return hostFromAuthority(authorityOf(rest));
}

function authorityOf(rest: string): string {
  const slash = rest.search(/[/?#]/);
  return slash === -1 ? rest : rest.slice(0, slash);
}

function hostFromAuthority(authority: string): string | undefined {
  const at = authority.lastIndexOf("@");
  const hostPort = at === -1 ? authority : authority.slice(at + 1);
  if (hostPort.startsWith("[")) {
    return bracketHost(hostPort);
  }
  const colon = hostPort.lastIndexOf(":");
  const host = colon === -1 ? hostPort : hostPort.slice(0, colon);
  return host.length > 0 ? host : undefined;
}

function bracketHost(hostPort: string): string | undefined {
  const end = hostPort.indexOf("]");
  if (end <= 1) {
    return undefined;
  }
  return hostPort.slice(1, end);
}

function normalizeHost(host: string): string {
  return host.trim().toLowerCase();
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
