import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import ts from "typescript";

import { generatePreloadSet } from "./preload-generate.mjs";

const outputs = [
  "preload/oi.generated.ts",
  "renderer/oi-api.d.ts",
  "main/registry.generated.ts",
] as const;

const generator = { input: "ipc", outputs };

it("emits one alias per recursive id and typechecks the generated files", async () => {
  await withFixture(recursiveFixture, async (root) => {
    await generatePreloadSet(root, generator);
    const preload = readOutput(root, outputs[0]);
    const types = readOutput(root, outputs[1]);
    const registry = readOutput(root, outputs[2]);
    for (const text of [preload, types]) {
      const aliases = aliasBodies(text);
      expect(aliases).toHaveLength(2);
      const inline = aliases.filter((alias) => isInline(alias, aliases));
      const block = aliases.filter((alias) => isBlock(alias, aliases));
      expect(inline).toHaveLength(1);
      expect(block).toHaveLength(1);
      const inlineAlias = inline[0];
      const blockAlias = block[0];
      if (inlineAlias === undefined || blockAlias === undefined) {
        throw new Error("alias");
      }
      expect(inlineAlias.body).toContain('"em"');
      expect(inlineAlias.body).toContain('"link"');
      expect(blockAlias.body).toContain('"quote"');
      expect(blockAlias.body).toContain('"list"');
      expect(mentions(blockAlias.body, inlineAlias.name)).toBe(true);
      expect(occurrences(text, '"text"')).toBe(1);
      expect(occurrences(text, '"paragraph"')).toBe(1);
      for (const name of usedAliases(text)) {
        expect(occurrences(text, `type ${name} `)).toBe(1);
      }
    }
    expect(occurrences(registry, "$id:")).toBeGreaterThan(2);
    expect(occurrences(registry, "$ref:")).toBeGreaterThan(0);
    expect(registry).toContain("readonly $id?: string;");
    expect(registry).toContain("readonly $ref?: string;");
    const closeChunk = preload
      .split("/** idempotent")
      .find((chunk) => chunk.includes("close("));
    expect(closeChunk).toBeDefined();
    expect(closeChunk).not.toContain("IpcRef_");
    expect(preload).toContain("bad_inline");
    expect(types).toContain("bad_inline");
    const found = diagnostics(root);
    expect(found.filter((line) => line.startsWith("TS2304"))).toEqual([]);
    expect(found.filter((line) => line.startsWith("TS2353"))).toEqual([]);
    expect(found).toEqual([]);
  });
});

it("leaves non-ref preload output without aliases", async () => {
  await withFixture(plainFixture, async (root) => {
    await generatePreloadSet(root, generator);
    const preload = readOutput(root, outputs[0]);
    const types = readOutput(root, outputs[1]);
    const registry = readOutput(root, outputs[2]);
    expect(preload).not.toContain("IpcRef_");
    expect(types).not.toContain("IpcRef_");
    expect(registry).not.toContain('"$ref":');
    expect(registry).not.toContain('"$id":');
    expect(registry).toContain("readonly $id?: string;");
    expect(registry).toContain("readonly $ref?: string;");
    expect(diagnostics(root)).toEqual([]);
  });
});

it("fails codegen when a ref has no definition", async () => {
  await expectFailure(missingRef, "ipc $ref has no definition: Missing");
});

it("fails codegen when a ref is a JSON pointer", async () => {
  await expectFailure(
    pointerRef,
    'ipc $ref is not a local id: "#/definitions/Node"',
  );
});

it("fails codegen when one id has two different bodies", async () => {
  await expectFailure(
    conflictingId,
    "ipc $id Node has conflicting definitions",
  );
});

it("fails codegen when a ref carries sibling keywords", async () => {
  await expectFailure(siblingRef, "ipc $ref has sibling keywords");
});

const closed = "{ additionalProperties: false } as const";

const recursiveFixture = `
import { Type } from "@sinclair/typebox";
const closed = ${closed};
const Inline = Type.Recursive((Self) =>
  Type.Union([
    Type.Object({ t: Type.Literal("text"), v: Type.String() }, closed),
    Type.Object(
      {
        t: Type.Union([
          Type.Literal("em"),
          Type.Literal("strong"),
          Type.Literal("del"),
        ]),
        c: Type.Array(Self),
      },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("link"),
        destination: Type.String(),
        c: Type.Array(Self),
      },
      closed,
    ),
  ]),
);
const Block = Type.Recursive((Self) =>
  Type.Union([
    Type.Object(
      { t: Type.Literal("paragraph"), inline: Type.Array(Inline) },
      closed,
    ),
    Type.Object(
      { t: Type.Literal("quote"), blocks: Type.Array(Self) },
      closed,
    ),
    Type.Object(
      {
        t: Type.Literal("list"),
        items: Type.Array(
          Type.Object({ blocks: Type.Array(Self) }, closed),
        ),
      },
      closed,
    ),
  ]),
);
export const openFile = {
  channel: "markdown.openFile",
  kind: "command" as const,
  request: Type.Object({}, closed),
  response: Type.Object(
    { blocks: Type.Array(Block), notes: Type.Array(Inline) },
    closed,
  ),
  errors: [
    {
      code: "bad_inline",
      retryable: false,
      detail: Type.Object({ inline: Type.Array(Inline) }, closed),
    },
  ],
  idempotent: true,
  expose: true,
  transport: "invoke" as const,
};
export const closeFile = {
  channel: "markdown.close",
  kind: "command" as const,
  request: Type.Object({ fileId: Type.String() }, closed),
  response: Type.Object({}, closed),
  errors: [],
  idempotent: true,
  expose: true,
  transport: "invoke" as const,
};
`;

const plainFixture = `
import { Type } from "@sinclair/typebox";
export const closeFile = {
  channel: "markdown.close",
  kind: "command" as const,
  request: Type.Object({ fileId: Type.String() }, { additionalProperties: false }),
  response: Type.Object({}, { additionalProperties: false }),
  errors: [],
  idempotent: true,
  expose: true,
  transport: "invoke" as const,
};
`;

const missingRef = `
export const broken = {
  channel: "markdown.openFile",
  kind: "command" as const,
  response: { $ref: "Missing" },
  errors: [],
  idempotent: true,
  expose: true,
  transport: "invoke" as const,
};
`;

const pointerRef = `
export const broken = {
  channel: "markdown.openFile",
  kind: "command" as const,
  response: { $ref: "#/definitions/Node" },
  errors: [],
  idempotent: true,
  expose: true,
  transport: "invoke" as const,
};
`;

const conflictingId = `
export const broken = {
  channel: "markdown.openFile",
  kind: "command" as const,
  response: {
    type: "object",
    properties: {
      a: { $id: "Node", type: "string" },
      b: { $id: "Node", type: "number" },
    },
  },
  errors: [],
  idempotent: true,
  expose: true,
  transport: "invoke" as const,
};
`;

const siblingRef = `
export const broken = {
  channel: "markdown.openFile",
  kind: "command" as const,
  response: { $ref: "Node", type: "object" },
  errors: [],
  idempotent: true,
  expose: true,
  transport: "invoke" as const,
};
`;

function withFixture(
  source: string,
  check: (root: string) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oi-ref-"));
  return writeIpc(root, source)
    .then(() => check(root))
    .finally(() => {
      rmSync(root, { recursive: true, force: true });
    });
}

async function expectFailure(source: string, message: string): Promise<void> {
  await withFixture(source, async (root) => {
    await expect(generatePreloadSet(root, generator)).rejects.toThrow(message);
    expect(outputs.some((file) => existsSync(path.join(root, file)))).toBe(
      false,
    );
  });
}

async function writeIpc(root: string, source: string): Promise<void> {
  mkdirSync(path.join(root, "ipc"), { recursive: true });
  await writeFile(path.join(root, "ipc", "sample.ts"), source);
}

function readOutput(root: string, file: string): string {
  return readFileSync(path.join(root, file), "utf8");
}

type AliasBody = { readonly name: string; readonly body: string };

function aliasBodies(text: string): AliasBody[] {
  const marks = [...text.matchAll(/\btype (IpcRef_[A-Za-z0-9_]+) =/g)];
  return marks.map((mark, index) => {
    const name = mark[1];
    if (name === undefined) {
      throw new Error("alias");
    }
    const next = marks[index + 1];
    const end = next === undefined ? text.length : next.index;
    return { name, body: text.slice(mark.index + mark[0].length, end) };
  });
}

function isInline(alias: AliasBody, aliases: readonly AliasBody[]): boolean {
  return (
    mentions(alias.body, alias.name) &&
    aliases.every(
      (other) => other.name === alias.name || !mentions(alias.body, other.name),
    )
  );
}

function isBlock(alias: AliasBody, aliases: readonly AliasBody[]): boolean {
  return (
    mentions(alias.body, alias.name) &&
    aliases.some(
      (other) => other.name !== alias.name && mentions(alias.body, other.name),
    )
  );
}

function usedAliases(text: string): Set<string> {
  const names = new Set<string>();
  for (const mark of text.matchAll(/\b(IpcRef_[A-Za-z0-9_]+)\b/g)) {
    const name = mark[1];
    if (name !== undefined) {
      names.add(name);
    }
  }
  return names;
}

function mentions(text: string, name: string): boolean {
  return new RegExp(`\\b${name}\\b`).test(text);
}

function occurrences(text: string, needle: string): number {
  let count = 0;
  let from = 0;
  while (from < text.length) {
    const found = text.indexOf(needle, from);
    if (found === -1) {
      return count;
    }
    count += 1;
    from = found + needle.length;
  }
  return count;
}

function diagnostics(root: string): string[] {
  const files = outputs.map((file) => path.resolve(root, file));
  const wanted = new Set(files);
  const program = ts.createProgram(files, {
    strict: true,
    noEmit: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    lib: ["lib.es2022.d.ts"],
    skipLibCheck: true,
  });
  return ts
    .getPreEmitDiagnostics(program)
    .filter(
      (item) =>
        item.file !== undefined && wanted.has(path.resolve(item.file.fileName)),
    )
    .map((item) => {
      const message = ts.flattenDiagnosticMessageText(item.messageText, "\n");
      return `TS${String(item.code)} ${message}`;
    });
}
