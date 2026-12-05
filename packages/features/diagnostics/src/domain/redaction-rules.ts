/**
 * 导出包的脱敏。字符串标记与
 * packages/platform-node/src/logging/value-guard.ts 的 scrubToken 相同。
 * 适配器读日志时先走 guardDiagRecord。密钥打成 [redacted]，不哈希。
 * 正文、译文、提示词只留长度和 sha256。
 */

export const REDACTED = "[redacted]";

export const LOG_DISPLAY_NAME = "调试日志" as const;

const tokenPattern = /^[a-z0-9_.:-]*$/u;
const uuidPattern =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/u;
const timestampPattern = /^[0-9TZ:.+-]+$/u;
const githubPrefixes = [
  "ghp_",
  "gho_",
  "ghu_",
  "ghs_",
  "ghr_",
  "github_pat_",
] as const;
const awsAccessKeyPattern = /(?:AKIA|ASIA)[A-Za-z0-9]{16}/u;
const longHexPattern = /[0-9a-fA-F]{40,}/u;
const entropyMinLength = 20;
const entropyMinBits = 4;

export type RevealLabel =
  | "在访达中显示"
  | "在资源管理器中显示"
  | "在文件管理器中显示";

export type PlatformSummary = "win32" | "darwin" | "linux" | "other";

export type SettingsSummary = "configured" | "unconfigured" | "unavailable";

export type PackSample = {
  readonly length: number;
  readonly sha256?: string;
};

export type DiagnosticPack = {
  readonly version: string;
  readonly platform: PlatformSummary;
  readonly settings: { readonly parseService: SettingsSummary };
  readonly counts: {
    readonly events: number;
    readonly omitted: boolean;
    readonly errorCodes: Readonly<Record<string, number>>;
  };
  readonly durations: readonly {
    readonly step: string;
    readonly count: number;
    readonly totalMs: number;
  }[];
  readonly samples: {
    readonly body: PackSample;
    readonly translation: PackSample;
    readonly prompt: PackSample;
  };
};

export type DroppedText = {
  readonly body: string;
  readonly translation: string;
  readonly prompt: string;
};

export type PackInput = {
  readonly version: string;
  readonly platform: string;
  readonly settings: SettingsSummary;
  readonly events: readonly unknown[];
  readonly omitted: boolean;
  readonly dropped: DroppedText;
};

export function scrubToken(value: string): string {
  if (containsSecret(value) || value.length > 64 || !tokenPattern.test(value)) {
    return REDACTED;
  }
  return value;
}

export function revealLabelFor(platform: string): RevealLabel {
  if (platform === "darwin") {
    return "在访达中显示";
  }
  if (platform === "win32") {
    return "在资源管理器中显示";
  }
  return "在文件管理器中显示";
}

export function platformSummary(platform: string): PlatformSummary {
  if (platform === "win32" || platform === "darwin" || platform === "linux") {
    return platform;
  }
  return "other";
}

export function exportFileName(filePath: string): string | undefined {
  const slash = Math.max(filePath.lastIndexOf("/"), filePath.lastIndexOf("\\"));
  const name = slash < 0 ? filePath : filePath.slice(slash + 1);
  if (!safeBaseName(name)) {
    return undefined;
  }
  return name;
}

export function assembleDiagnosticPack(
  input: PackInput,
  digest: (text: string) => string,
): DiagnosticPack {
  const summary = summarize(input.events);
  return {
    version: scrubToken(input.version),
    platform: platformSummary(input.platform),
    settings: { parseService: input.settings },
    counts: {
      events: summary.events,
      omitted: input.omitted,
      errorCodes: summary.errorCodes,
    },
    durations: summary.durations,
    samples: {
      body: sample(input.dropped.body, digest),
      translation: sample(input.dropped.translation, digest),
      prompt: sample(input.dropped.prompt, digest),
    },
  };
}

export function packLeaks(json: string): boolean {
  const lower = json.toLowerCase();
  return (
    lower.includes("authorization") ||
    lower.includes("bearer") ||
    lower.includes("sk-") ||
    lower.includes("oitest_") ||
    json.includes("\\") ||
    json.includes(":/") ||
    /\/(?:home|users|tmp|var)\//u.test(json)
  );
}

function safeBaseName(name: string): boolean {
  if (name.length === 0 || name.length > 255) {
    return false;
  }
  if (name === "." || name === "..") {
    return false;
  }
  return !name.includes("/") && !name.includes("\\");
}

function sample(text: string, digest: (text: string) => string): PackSample {
  if (text.length === 0) {
    return { length: 0 };
  }
  const sha256 = digest(text);
  if (sha256.includes(text)) {
    return { length: text.length };
  }
  return { length: text.length, sha256 };
}

type Duration = { count: number; totalMs: number };

function summarize(events: readonly unknown[]): {
  readonly events: number;
  readonly errorCodes: Record<string, number>;
  readonly durations: DiagnosticPack["durations"];
} {
  const errorCodes: Record<string, number> = {};
  const durations = new Map<string, Duration>();
  for (const event of events) {
    takeEvent(event, errorCodes, durations);
  }
  return {
    events: events.length,
    errorCodes,
    durations: orderedDurations(durations),
  };
}

function takeEvent(
  event: unknown,
  errorCodes: Record<string, number>,
  durations: Map<string, Duration>,
): void {
  const record = asRecord(event);
  if (record === undefined) {
    return;
  }
  const code = readString(record, "error_class");
  if (code !== undefined && code.length > 0) {
    const token = scrubToken(code);
    errorCodes[token] = (errorCodes[token] ?? 0) + 1;
  }
  const step = readString(record, "step");
  const durationMs = readDuration(record.duration_ms);
  if (step === undefined || step.length === 0 || durationMs === undefined) {
    return;
  }
  const token = scrubToken(step);
  const current = durations.get(token) ?? { count: 0, totalMs: 0 };
  durations.set(token, {
    count: current.count + 1,
    totalMs: current.totalMs + durationMs,
  });
}

function orderedDurations(
  durations: ReadonlyMap<string, Duration>,
): DiagnosticPack["durations"] {
  return [...durations.entries()].sort(byStep).map(([step, item]) => ({
    step,
    count: item.count,
    totalMs: item.totalMs,
  }));
}

function byStep(
  left: readonly [string, Duration],
  right: readonly [string, Duration],
): number {
  if (left[0] < right[0]) {
    return -1;
  }
  if (left[0] > right[0]) {
    return 1;
  }
  return 0;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}

function readString(
  record: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = record[key];
  if (typeof value !== "string") {
    return undefined;
  }
  return value;
}

function readDuration(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}

function containsSecret(value: string): boolean {
  return hasHardSecret(value) || isHighEntropy(value);
}

function hasHardSecret(value: string): boolean {
  return (
    containsMarker(value) ||
    containsProviderToken(value) ||
    isAbsolutePath(value) ||
    containsQuerySecret(value)
  );
}

function containsMarker(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    lower.includes("authorization") ||
    lower.includes("bearer") ||
    lower.includes("sk-") ||
    lower.includes("oitest_")
  );
}

function containsProviderToken(value: string): boolean {
  const lower = value.toLowerCase();
  for (const prefix of githubPrefixes) {
    if (lower.includes(prefix)) {
      return true;
    }
  }
  return awsAccessKeyPattern.test(value) || longHexPattern.test(value);
}

function isHighEntropy(value: string): boolean {
  if (value.length < entropyMinLength) {
    return false;
  }
  if (uuidPattern.test(value) || timestampPattern.test(value)) {
    return false;
  }
  return shannonBits(value) >= entropyMinBits;
}

function shannonBits(value: string): number {
  const counts = new Map<string, number>();
  for (const char of value) {
    counts.set(char, (counts.get(char) ?? 0) + 1);
  }
  let bits = 0;
  for (const count of counts.values()) {
    const probability = count / value.length;
    bits -= probability * Math.log2(probability);
  }
  return bits;
}

function containsQuerySecret(value: string): boolean {
  return (
    value.includes("access_token=") ||
    value.includes("client_id=") ||
    value.includes("client_secret=") ||
    value.includes("key=")
  );
}

function isAbsolutePath(value: string): boolean {
  return (
    value.startsWith("/") ||
    value.includes("\\") ||
    /^[A-Za-z]:[\\/]/u.test(value)
  );
}
