export function hostnameOf(baseUrl: string): string | null {
  try {
    const url = new URL(baseUrl);
    if (url.username !== "" || url.password !== "") {
      return null;
    }
    if (url.searchParams.has("key") || url.searchParams.has("access_token")) {
      return null;
    }
    return url.hostname;
  } catch {
    return null;
  }
}

export function hostAllowed(
  baseUrl: string,
  allowedHosts: readonly string[],
): boolean {
  const host = hostnameOf(baseUrl);
  if (host === null) {
    return false;
  }
  return allowedHosts.includes(host);
}

export function joinUrl(baseUrl: string, path: string): string {
  const trimmed = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${trimmed}${suffix}`;
}

export function urlContainsSecret(url: string, secret: string): boolean {
  return secret.length > 0 && url.includes(secret);
}
