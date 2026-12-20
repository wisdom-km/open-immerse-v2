const COMMON_SECRET =
  /(?:Bearer\s+)?(?:sk-[A-Za-z0-9_-]{8,}|oitest_[A-Za-z0-9_-]+|AIza[0-9A-Za-z_-]{8,}|bce-v3\/[A-Za-z0-9/_+-]+)/g;

const NON_SECRET_HEADERS = new Set([
  "accept",
  "anthropic-version",
  "content-type",
  "user-agent",
]);

export function secretsFromHeaders(
  headers: Readonly<Record<string, string>>,
): readonly string[] {
  const secrets: string[] = [];
  for (const [name, value] of Object.entries(headers)) {
    if (value === "") {
      continue;
    }
    if (NON_SECRET_HEADERS.has(name.toLowerCase())) {
      continue;
    }
    secrets.push(value);
    if (value.toLowerCase().startsWith("bearer ")) {
      secrets.push(value.slice(7).trim());
    }
  }
  return secrets;
}

export function redactRemote(
  value: string | null,
  secrets: readonly string[],
): string | null {
  if (value === null || value === "") {
    return value === "" ? null : value;
  }
  let next = value;
  const ordered = [...secrets]
    .filter((secret) => secret.length >= 4)
    .sort((left, right) => right.length - left.length);
  for (const secret of ordered) {
    if (next.includes(secret)) {
      next = next.split(secret).join("[redacted]");
    }
  }
  next = next.replace(COMMON_SECRET, "[redacted]");
  return next === "" ? null : next;
}
