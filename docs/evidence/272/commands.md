# 命令日志

PR #272。实现提交 `6c2f457a9aba79464bc942afa54e943ebe66da81`，类型收窄提交 `1366d7a3c0fd7607aa973ecd0274f46f9cadcc66`。基线 official main `44563e00c4556a16ea8a4dc3d0aa93eeaf5ad17c`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`，退出码 0。`corepack pnpm --version` 打印 `10.34.9`，退出码 0。没有跑 Python，没有核对 uv。

下面各条的工作目录是仓库根。退出码是该条命令自己的退出码。交接写 `pnpm` 与 `npx vitest`、`npx tsc`。本仓 AGENTS.md 要求 `corepack pnpm`，所以实际 argv 用 `corepack pnpm` 与 `corepack pnpm exec vitest` / `corepack pnpm exec tsc`。本文件在随后的提交。

## git rev-parse

在 `6c2f457` 上。

argv：`git rev-parse origin/main`

退出码 0。打印 `44563e00c4556a16ea8a4dc3d0aa93eeaf5ad17c`。与交接基线相同。

## pnpm install

在 `6c2f457` 上。

argv：`corepack pnpm install --frozen-lockfile`

退出码 0。Lockfile is up to date，Already up to date。警告 `Ignored build scripts: esbuild@0.28.2`。`pnpm-lock.yaml` 没有改动。

## codegen 与生成文件

在 `6c2f457` 上。

argv：`corepack pnpm codegen`

退出码 0。打印 `codegen: 1 generators`。

argv：`git diff --exit-code -- apps/desktop/src/preload/oi.generated.ts apps/desktop/src/renderer/oi-api.d.ts`

退出码 0。这两个文件与基线一致。

argv：`git diff -- apps/desktop/src/main/ipc/registry.generated.ts`

退出码 0。相对 HEAD 没有未提交的差。相对 main 只有两行，见文末 numstat。`1366d7a` 上的 `GATE_BASE=origin/main corepack pnpm check` 再次跑了 codegen，末尾 `git diff --exit-code` 退出码 0。

## vitest codegen

在 `6c2f457` 上。

argv：`corepack pnpm exec vitest run tools/codegen`

退出码 0。Test Files 10 passed。

## vitest desktop

在 `6c2f457` 上。

argv：`corepack pnpm exec vitest run apps/desktop/test/ipc-guard.test.ts apps/desktop/test`

退出码 0。Test Files 35 passed。

## typecheck 与两份 tsc

在 `6c2f457` 上：

argv：`corepack pnpm typecheck`

退出码 2。`tools/codegen/preload-recursive-ref.test.ts` 的 `TS2322`：正则捕获组是 `string | undefined`。没有 `registry.generated.ts` 的 `$ref` / `$id` 错误。

argv：`corepack pnpm exec tsc --noEmit -p tsconfig.ui.json`

退出码 0。

argv：`corepack pnpm exec tsc --noEmit -p apps/desktop/tsconfig.preload.json`

退出码 0。

收窄捕获组之后、提交 `1366d7a` 之前，工作区内容与该提交相同：

argv：`corepack pnpm typecheck`

退出码 0。这条命令会再跑根 `tsconfig.json`、`tsconfig.ui.json`、`apps/desktop/tsconfig.preload.json`。

## pnpm check

在 `6c2f457` 上：

argv：`GATE_BASE=origin/main corepack pnpm check`

退出码 2。停在 typecheck 的同一处 `TS2322`。format 已经通过。

在 `1366d7a` 上：

argv：`GATE_BASE=origin/main corepack pnpm check`

退出码 0。format、lint、typecheck、typecheck:core、check:size、check:deps、check:core-tests、三份 license、check-one-slice（0 feature slice）、check-commits、check-hotspots、check-pr-size、codegen、G7 `git diff --exit-code` 都通过。

check-file-size 打印既有的 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，本单没改这个文件。check-pr-size 打印 `1129 non-generated lines ("G12")`，并打印 former hint 600。

## check-docs 与 check-arch-graph

在 `6c2f457` 上。

argv：`node tools/check-docs/check.mjs --strict`

退出码 0。

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。

本文件在工作区时再跑：

argv：`node tools/check-docs/check.mjs --strict`

退出码 0。findings: 0。

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。

## 全仓 vitest

在 `6c2f457` 上：

argv：`corepack pnpm exec vitest run`

退出码 1。Test Files 3 failed | 236 passed（239）。Tests 3 failed | 1191 passed | 3 skipped（1197）。

失败：

- `tools/check-one-slice/slice.test.ts`：5000ms 超时。
- `tools/codegen/drift.test.ts`：5000ms 超时。
- `tools/gate-remediation/g3.test.ts`：`expected 2 to be +0`。它要求仓库类型检查退出码 0，当时还有上面的 `TS2322`。

`1366d7a` 上先单独重跑这 3 个，加上 `tools/codegen/preload-recursive-ref.test.ts`：

argv：`corepack pnpm exec vitest run tools/check-one-slice/slice.test.ts tools/codegen/drift.test.ts tools/gate-remediation/g3.test.ts tools/codegen/preload-recursive-ref.test.ts`

退出码 0。Test Files 4 passed。Tests 9 passed。

然后全仓再跑：

argv：`corepack pnpm exec vitest run`

退出码 0。Test Files 239 passed。Tests 1194 passed | 3 skipped（1197）。Type Errors no errors。

## git diff

在 `1366d7a` 上，本证据文件尚未提交。

argv：`git diff --name-only origin/main...HEAD`

退出码 0。文件：

- `apps/desktop/src/main/ipc/payload-schema.ts`
- `apps/desktop/src/main/ipc/registry.generated.ts`
- `apps/desktop/test/payload-schema.test.ts`
- `tools/codegen/preload-generate.mjs`
- `tools/codegen/preload-recursive-ref.test.ts`
- `tools/codegen/preload-render-api.mjs`
- `tools/codegen/preload-render-error.mjs`
- `tools/codegen/preload-render-registry.mjs`
- `tools/codegen/preload-render-types.mjs`
- `tools/codegen/preload-schema-refs.d.mts`
- `tools/codegen/preload-schema-refs.mjs`
- `tools/codegen/preload-schema-type.mjs`

argv：`git diff --numstat origin/main...HEAD`

退出码 0。

```
158	12	apps/desktop/src/main/ipc/payload-schema.ts
2	0	apps/desktop/src/main/ipc/registry.generated.ts
260	0	apps/desktop/test/payload-schema.test.ts
4	2	tools/codegen/preload-generate.mjs
371	0	tools/codegen/preload-recursive-ref.test.ts
29	22	tools/codegen/preload-render-api.mjs
5	5	tools/codegen/preload-render-error.mjs
2	0	tools/codegen/preload-render-registry.mjs
22	16	tools/codegen/preload-render-types.mjs
9	0	tools/codegen/preload-schema-refs.d.mts
148	0	tools/codegen/preload-schema-refs.mjs
52	10	tools/codegen/preload-schema-type.mjs
```

`oi.generated.ts` 与 `oi-api.d.ts` 不在 diff 里。`registry.generated.ts` 只多：

```
  readonly $id?: string;
  readonly $ref?: string;
```

## 临时暴露 10 条 markdown 通道

在 `1366d7a` 上，只改工作区，不提交。把 `packages/contracts/src/ipc/markdown.ts` 里 10 处 `expose: false as const` 改成 `expose: true as const`，然后还原：

argv：`git checkout -- packages/contracts/src/ipc/markdown.ts apps/desktop/src/preload/oi.generated.ts apps/desktop/src/renderer/oi-api.d.ts apps/desktop/src/main/ipc/registry.generated.ts`

还原后 `git status --porcelain` 为空。`git diff --exit-code` 对 `oi.generated.ts`、`oi-api.d.ts`、`markdown.ts` 退出码 0。`registry.generated.ts` 相对 HEAD 无差。

暴露期间：

argv：`corepack pnpm codegen`

退出码 0。`oi.generated.ts` 与 `oi-api.d.ts` 各有 `type IpcRef_T2` 与 `type IpcRef_T3` 一次。注册表数据里有 `$ref`，类型声明处没有别名定义。

argv：`corepack pnpm typecheck`

退出码 2。唯一错误是 `apps/desktop/test/reading-command-surface.test.ts(41,5)` 的 `TS2344`：`Window["oi"]` 的键多了 `markdown`。没有 `TS2353`，没有 `TS2304`，没有 `Cannot find name`。

argv：`corepack pnpm exec tsc --noEmit --pretty false -p tsconfig.ui.json`

退出码 2。同一处 `TS2344`。

argv：`corepack pnpm exec tsc --noEmit --pretty false -p apps/desktop/tsconfig.preload.json`

退出码 0。

argv：`corepack pnpm exec vitest run apps/desktop/test/ipc-production-assembly.test.ts apps/desktop/test/reading-command-surface.test.ts`

退出码 1。Test Files 2 failed。

- `ipc-production-assembly.test.ts`：`Error: missing ipc handler`（`ipc-router.ts` 抛出）。
- `reading-command-surface.test.ts`：暴露键列表多了 markdown 通道，断言失败。

这两项是 T3-2，不算本单失败。暴露改动没有提交。
