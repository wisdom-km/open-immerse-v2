import { canonicalJson } from "./canonical-json.mjs";

const localId = /^[A-Za-z_][A-Za-z0-9_]*$/;
const arrayKeys = ["anyOf", "allOf", "oneOf"];
const nestedKeys = ["items", "additionalProperties", "not", "contains"];
const mapKeys = ["properties", "patternProperties", "$defs", "definitions"];

/**
 * `$id` 在一棵 schema 里可以内联多次。别名是 `IpcRef_<id>`，只按 id 收一次。
 * 同一个 id 的正文不同就失败。没有任何 `$ref` 时 `usesRefs` 为假，类型输出保持原样。
 */
export function collectRefCatalog(descriptors) {
  const definitions = new Map();
  const refs = [];
  for (const descriptor of descriptors) {
    for (const schema of descriptorSchemas(descriptor)) {
      walkSchema(schema, definitions, refs);
    }
  }
  assertRefsResolve(refs, definitions);
  return {
    usesRefs: refs.length > 0,
    entries: [...definitions.values()].sort(byAlias),
    aliasFor(id) {
      const found = definitions.get(id);
      return found === undefined ? undefined : found.alias;
    },
  };
}

function descriptorSchemas(descriptor) {
  const schemas = [];
  if (descriptor.kind === "event") {
    schemas.push(descriptor.payload);
  } else {
    if (descriptor.request !== null) {
      schemas.push(descriptor.request);
    }
    schemas.push(descriptor.response);
  }
  for (const error of descriptor.errors ?? []) {
    if (error.detail !== null && error.detail !== undefined) {
      schemas.push(error.detail);
    }
  }
  return schemas;
}

function walkSchema(schema, definitions, refs) {
  if (!isRecord(schema)) {
    return;
  }
  if (Object.hasOwn(schema, "$ref")) {
    refs.push(readRef(schema));
    return;
  }
  if (Object.hasOwn(schema, "$id")) {
    recordDefinition(schema, definitions);
  }
  walkChildren(schema, definitions, refs);
}

function walkChildren(schema, definitions, refs) {
  for (const key of arrayKeys) {
    walkArray(schema[key], definitions, refs);
  }
  for (const key of nestedKeys) {
    walkSchema(schema[key], definitions, refs);
  }
  for (const key of mapKeys) {
    walkMap(schema[key], definitions, refs);
  }
}

function walkArray(value, definitions, refs) {
  if (!Array.isArray(value)) {
    return;
  }
  for (const item of value) {
    walkSchema(item, definitions, refs);
  }
}

function walkMap(value, definitions, refs) {
  if (!isRecord(value)) {
    return;
  }
  for (const child of Object.values(value)) {
    walkSchema(child, definitions, refs);
  }
}

function readRef(schema) {
  if (Object.keys(schema).length !== 1) {
    throw new Error("ipc $ref has sibling keywords");
  }
  const id = schema.$ref;
  if (!isLocalId(id)) {
    throw new Error(`ipc $ref is not a local id: ${show(id)}`);
  }
  return id;
}

function recordDefinition(schema, definitions) {
  const id = schema.$id;
  if (!isLocalId(id)) {
    throw new Error(`ipc $id is not an identifier: ${show(id)}`);
  }
  const canonical = canonicalJson(schema);
  const existing = definitions.get(id);
  if (existing !== undefined) {
    if (existing.canonical !== canonical) {
      throw new Error(`ipc $id ${id} has conflicting definitions`);
    }
    return;
  }
  definitions.set(id, {
    id,
    alias: `IpcRef_${id}`,
    node: schema,
    canonical,
  });
}

function assertRefsResolve(refs, definitions) {
  for (const id of refs) {
    if (!definitions.has(id)) {
      throw new Error(`ipc $ref has no definition: ${id}`);
    }
  }
}

function byAlias(left, right) {
  return left.alias.localeCompare(right.alias);
}

function isLocalId(id) {
  return typeof id === "string" && localId.test(id);
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function show(value) {
  const text = JSON.stringify(value);
  return text === undefined ? String(value) : text;
}
