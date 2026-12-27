import { expect, expectTypeOf, it } from "vitest";

import { ipcRegistry } from "../src/main/ipc/registry.generated.js";
import type {
  IpcJsonSchema,
  IpcRegistryEntry,
} from "../src/main/ipc/registry.generated.js";
import { createOi } from "../src/preload/oi.generated.js";

// secretRef stays off every schema. secret is allowed only on the save request.
// Do not delete secretRef to make a failure go away.
const forbidden = ["secretRef"] as const;

it("keeps secretRef off the registry and preload", () => {
  const names = surfaceNames();
  for (const name of forbidden) {
    expect(names, name).not.toContain(name);
  }
  expect(names).toContain("settings.saveParseService");
  expect(names).toContain("settings.getParseServiceStatus");
});

it("puts secret only on the save request", () => {
  for (const entry of ipcRegistry) {
    if (entry.kind !== "command") {
      continue;
    }
    const response = schemaNames(entry.response);
    expect(response, entry.channel).not.toContain("secret");
    expect(response, entry.channel).not.toContain("secretRef");
    const request = schemaNames(entry.request);
    expect(request, entry.channel).not.toContain("secretRef");
    if (
      entry.channel === "settings.saveParseService" ||
      entry.channel === "settings.saveAiService"
    ) {
      expect(request).toContain("secret");
    } else {
      expect(request, entry.channel).not.toContain("secret");
    }
  }
});

it("types the window and preload without parse namespaces or secret fields", () => {
  expectTypeOf<
    Extract<Names<Window["oi"]>, ForbiddenName>
  >().toEqualTypeOf<never>();
  expectTypeOf<
    Extract<Names<ReturnType<typeof createOi>>, ForbiddenName>
  >().toEqualTypeOf<never>();
});

type ForbiddenName = (typeof forbidden)[number];

type Depth = [0, 0, 0, 0, 0, 0, 0, 0];

type Names<T> = Walk<T, Depth>;

type Walk<T, Left extends readonly unknown[]> = Left["length"] extends 0
  ? never
  : T extends File | Blob | EventTarget
    ? never
    : T extends readonly (infer Item)[]
      ? Walk<Item, Drop<Left>>
      : T extends object
        ? {
            [Key in keyof T]-?: Key extends string
              ? Key | CallOrValue<T[Key], Drop<Left>>
              : never;
          }[keyof T]
        : never;

type CallOrValue<T, Left extends readonly unknown[]> = T extends (
  ...args: infer Args
) => infer Result
  ? Walk<Args[number], Left> | Walk<Awaited<Result>, Left>
  : Walk<T, Left>;

type Drop<Left extends readonly unknown[]> = Left extends readonly [
  unknown,
  ...infer Rest,
]
  ? Rest
  : [];

function surfaceNames(): readonly string[] {
  const paths = keyPaths(preload());
  const names: string[] = [...registryNames(ipcRegistry), ...paths];
  for (const path of paths) {
    names.push(...path.split("."));
  }
  return names;
}

function registryNames(
  entries: readonly IpcRegistryEntry[],
): readonly string[] {
  const names: string[] = [];
  for (const entry of entries) {
    names.push(entry.channel);
    if (entry.kind === "command") {
      names.push(...schemaNames(entry.request), ...schemaNames(entry.response));
    } else {
      names.push(...schemaNames(entry.payload));
    }
  }
  return names;
}

function schemaNames(schema: IpcJsonSchema | null): readonly string[] {
  if (schema === null) {
    return [];
  }
  const names: string[] = [];
  const properties = schema.properties;
  if (properties !== undefined) {
    for (const key of Object.keys(properties)) {
      names.push(key);
      const child = properties[key];
      if (child !== undefined) {
        names.push(...schemaNames(child));
      }
    }
  }
  const required = schema.required;
  if (required !== undefined) {
    names.push(...required);
  }
  if (typeof schema.const === "string") {
    names.push(schema.const);
  }
  if (schema.items !== undefined) {
    names.push(...schemaNames(schema.items));
  }
  const variants = schema.anyOf;
  if (variants !== undefined) {
    for (const variant of variants) {
      names.push(...schemaNames(variant));
    }
  }
  return names;
}

function preload(): unknown {
  return createOi({
    invoke: () => Promise.resolve(undefined),
    invokeDropped: () => Promise.resolve(undefined),
    subscribe: () => () => undefined,
  });
}

function keyPaths(value: unknown, prefix = ""): readonly string[] {
  if (typeof value === "function") {
    return prefix === "" ? [] : [prefix];
  }
  if (typeof value !== "object" || value === null) {
    return [];
  }
  const paths: string[] = [];
  for (const key of Object.keys(value).sort()) {
    const next = prefix === "" ? key : `${prefix}.${key}`;
    paths.push(...keyPaths(record(value)[key], next));
  }
  return paths;
}

function record(value: object): Record<string, unknown> {
  return value as Record<string, unknown>;
}
