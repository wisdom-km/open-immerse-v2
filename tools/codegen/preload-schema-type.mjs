export function renderSchemaType(schema, catalog, expanding = false) {
  if (Object.hasOwn(schema, "$ref")) {
    return refAlias(schema, catalog);
  }
  const alias = definitionAlias(schema, catalog, expanding);
  if (alias !== undefined) {
    return alias;
  }
  if (Array.isArray(schema.anyOf)) {
    return schema.anyOf
      .map((item) => renderSchemaType(item, catalog))
      .join(" | ");
  }
  if (Object.hasOwn(schema, "const")) {
    return JSON.stringify(schema.const);
  }
  if (schema.type === "object") {
    return `Readonly<${renderObject(schema, catalog)}>`;
  }
  if (schema.type === "array") {
    return `readonly (${renderSchemaType(schema.items, catalog)})[]`;
  }
  return primitive(schema.type);
}

export function renderRefAliases(catalog) {
  if (!catalog.usesRefs) {
    return "";
  }
  return catalog.entries
    .map((entry) => {
      const body = renderSchemaType(entry.node, catalog, true);
      return `type ${entry.alias} = ${body};`;
    })
    .join("\n");
}

export function renderResponse(schema, catalog) {
  const rendered = renderSchemaType(schema, catalog);
  if (schema.type === "object") {
    return rendered;
  }
  return `Readonly<${rendered}>`;
}

function definitionAlias(schema, catalog, expanding) {
  if (expanding || !catalog.usesRefs || !Object.hasOwn(schema, "$id")) {
    return undefined;
  }
  const alias = catalog.aliasFor(schema.$id);
  if (alias === undefined) {
    throw new Error(`ipc $id has no alias: ${String(schema.$id)}`);
  }
  return alias;
}

function refAlias(schema, catalog) {
  const alias = catalog.aliasFor(schema.$ref);
  if (alias === undefined) {
    throw new Error(`ipc $ref has no definition: ${String(schema.$ref)}`);
  }
  return alias;
}

function renderObject(schema, catalog) {
  const required = new Set(schema.required ?? []);
  const properties = schema.properties ?? {};
  const fields = Object.keys(properties)
    .sort()
    .map((key) =>
      renderField(key, properties[key], required.has(key), catalog),
    );
  return `{ ${fields.join("; ")} }`;
}

function renderField(key, schema, isRequired, catalog) {
  const optional = isRequired ? "" : "?";
  return `${key}${optional}: ${renderSchemaType(schema, catalog)}`;
}

function primitive(type) {
  if (type === "string") {
    return "string";
  }
  if (type === "boolean") {
    return "boolean";
  }
  if (type === "number" || type === "integer") {
    return "number";
  }
  if (type === "null") {
    return "null";
  }
  if (type === undefined) {
    return "unknown";
  }
  throw new Error("ipc schema type");
}
