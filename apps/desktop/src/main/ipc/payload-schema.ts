import type { IpcJsonSchema } from "./registry.generated.js";

/**
 * 同一份 payload 上连续解析 `$ref` 的上限。正常递归会先进入数组元素或对象字段，
 * 这一层计数清零。只挡住 schema 自己绕圈、却不消耗数据的环。
 */
const maxSamePayloadRefs = 64;

/**
 * 沿数据往下走的层数上限。合法的深层 Markdown 远低于这个值；
 * 再往下就当异常 schema 或成环的数据，返回 false，避免栈溢出。
 */
const maxPayloadDepth = 512;

type Definition =
  | { readonly ok: true; readonly schema: IpcJsonSchema }
  | { readonly ok: false };

type MatchContext = {
  readonly defs: ReadonlyMap<string, Definition>;
  readonly depth: number;
};

export function payloadMatches(
  schema: IpcJsonSchema | null,
  payload: unknown,
): boolean {
  if (schema === null) {
    return payload === undefined;
  }
  return matchesSchema(
    schema,
    payload,
    { defs: collectDefinitions(schema), depth: 0 },
    new Set(),
  );
}

function matchesSchema(
  schema: IpcJsonSchema,
  payload: unknown,
  ctx: MatchContext,
  seen: Set<string>,
): boolean {
  if (ctx.depth > maxPayloadDepth) {
    return false;
  }
  if (schema.$ref !== undefined) {
    return refMatches(schema.$ref, payload, ctx, seen);
  }
  if (schema.anyOf !== undefined) {
    return schema.anyOf.some((item) => matchesSchema(item, payload, ctx, seen));
  }
  if (!constMatches(schema, payload)) {
    return false;
  }
  if (schema.type === undefined) {
    // TypeBox Unknown serializes as {}. Const-only schemas already matched above.
    return true;
  }
  return typeMatches(schema, payload, ctx);
}

function refMatches(
  id: string,
  payload: unknown,
  ctx: MatchContext,
  seen: Set<string>,
): boolean {
  if (seen.has(id) || seen.size >= maxSamePayloadRefs) {
    return false;
  }
  const definition = ctx.defs.get(id);
  if (definition === undefined || !definition.ok) {
    return false;
  }
  seen.add(id);
  try {
    return matchesSchema(definition.schema, payload, ctx, seen);
  } finally {
    seen.delete(id);
  }
}

function constMatches(schema: IpcJsonSchema, payload: unknown): boolean {
  if (!Object.hasOwn(schema, "const")) {
    return true;
  }
  return schema.const === payload;
}

function typeMatches(
  schema: IpcJsonSchema,
  payload: unknown,
  ctx: MatchContext,
): boolean {
  switch (schema.type) {
    case "object":
      return objectMatches(schema, payload, ctx);
    case "array":
      return arrayMatches(schema, payload, ctx);
    case "string":
      return stringMatches(schema, payload);
    case "boolean":
      return typeof payload === "boolean";
    case "number":
      return typeof payload === "number" && Number.isFinite(payload);
    case "integer":
      return typeof payload === "number" && Number.isInteger(payload);
    case "null":
      return payload === null;
    default:
      return false;
  }
}

function objectMatches(
  schema: IpcJsonSchema,
  payload: unknown,
  ctx: MatchContext,
): boolean {
  if (!isRecord(payload)) {
    return false;
  }
  return (
    requiredPresent(schema, payload) &&
    propertiesMatch(schema, payload, ctx) &&
    extrasAllowed(schema, payload)
  );
}

function requiredPresent(
  schema: IpcJsonSchema,
  payload: Record<string, unknown>,
): boolean {
  for (const key of schema.required ?? []) {
    if (!Object.hasOwn(payload, key)) {
      return false;
    }
  }
  return true;
}

function propertiesMatch(
  schema: IpcJsonSchema,
  payload: Record<string, unknown>,
  ctx: MatchContext,
): boolean {
  const properties = schema.properties ?? {};
  for (const key of Object.keys(properties)) {
    const child = properties[key];
    if (
      child !== undefined &&
      Object.hasOwn(payload, key) &&
      !descend(child, payload[key], ctx)
    ) {
      return false;
    }
  }
  return true;
}

function extrasAllowed(
  schema: IpcJsonSchema,
  payload: Record<string, unknown>,
): boolean {
  if (schema.additionalProperties !== false) {
    return true;
  }
  const known = new Set(Object.keys(schema.properties ?? {}));
  return Object.keys(payload).every((key) => known.has(key));
}

function stringMatches(schema: IpcJsonSchema, payload: unknown): boolean {
  if (typeof payload !== "string") {
    return false;
  }
  if (schema.minLength !== undefined && payload.length < schema.minLength) {
    return false;
  }
  if (
    schema.pattern !== undefined &&
    !new RegExp(schema.pattern).test(payload)
  ) {
    return false;
  }
  return true;
}

function arrayMatches(
  schema: IpcJsonSchema,
  payload: unknown,
  ctx: MatchContext,
): boolean {
  const items = schema.items;
  if (!Array.isArray(payload) || items === undefined) {
    return false;
  }
  return payload.every((item) => descend(items, item, ctx));
}

function descend(
  schema: IpcJsonSchema,
  payload: unknown,
  ctx: MatchContext,
): boolean {
  return matchesSchema(
    schema,
    payload,
    { defs: ctx.defs, depth: ctx.depth + 1 },
    new Set(),
  );
}

function collectDefinitions(
  schema: IpcJsonSchema,
): ReadonlyMap<string, Definition> {
  const defs = new Map<string, Definition>();
  walkDefinitions(schema, defs);
  return defs;
}

function walkDefinitions(
  schema: IpcJsonSchema,
  defs: Map<string, Definition>,
): void {
  recordId(schema, defs);
  for (const item of schema.anyOf ?? []) {
    walkDefinitions(item, defs);
  }
  if (schema.items !== undefined) {
    walkDefinitions(schema.items, defs);
  }
  for (const child of Object.values(schema.properties ?? {})) {
    walkDefinitions(child, defs);
  }
}

function recordId(schema: IpcJsonSchema, defs: Map<string, Definition>): void {
  const id = schema.$id;
  if (id === undefined) {
    return;
  }
  const existing = defs.get(id);
  if (existing === undefined) {
    defs.set(id, { ok: true, schema });
    return;
  }
  if (existing.ok && sameSchema(existing.schema, schema)) {
    return;
  }
  defs.set(id, { ok: false });
}

function sameSchema(left: IpcJsonSchema, right: IpcJsonSchema): boolean {
  return stableJson(left) === stableJson(right);
}

function stableJson(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }
  if (isRecord(value)) {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = sortValue(value[key]);
    }
    return sorted;
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
