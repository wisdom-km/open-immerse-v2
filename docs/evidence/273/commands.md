# 命令日志

PR #273。实现提交 `3eae25f92e86d81c68a70a183d3a495396e91a37`。基线 official main `baddf5b7c8962ba76cddc58e8bb320d9c04895fe`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`，退出码 0。`corepack pnpm --version` 打印 `10.34.9`，退出码 0。没有跑 Python，没有核对 uv。

下面各条的工作目录是仓库根。退出码是该条命令自己的退出码。交接写 `pnpm` 与 `npx vitest`、`npx tsc`。本仓 AGENTS.md 要求 `corepack pnpm`，所以实际 argv 用 `corepack pnpm` 与 `corepack pnpm exec vitest` / `corepack pnpm exec tsc`。本文件在随后的提交。验证发生在实现提交 `3eae25f` 上。

## git rev-parse

argv：`git rev-parse origin/main`

退出码 0。打印 `baddf5b7c8962ba76cddc58e8bb320d9c04895fe`。与交接基线相同。

## pnpm install

argv：`corepack pnpm install --frozen-lockfile`

退出码 0。Lockfile is up to date，Already up to date。警告 `Ignored build scripts: esbuild@0.28.2`。`pnpm-lock.yaml` 没有改动。

## contracts 测试

argv：`corepack pnpm exec vitest run packages/contracts`

退出码 0。Test Files 48 passed（48）。Tests 240 passed（240）。Type Errors no errors。

## codegen 与生成文件

argv：`corepack pnpm codegen`

退出码 0。打印 `codegen: 1 generators`。

argv：`git diff -- apps/desktop/src/preload/oi.generated.ts apps/desktop/src/renderer/oi-api.d.ts apps/desktop/src/main/ipc/registry.generated.ts`

退出码 0。相对 HEAD 没有未提交的差。相对 main 的差只涉及 `library.import` 与 `library.importDropped` 的成功体联合，以及 preload / `oi-api.d.ts` 上这两条通道的错误码联合。`registry.generated.ts` 不含 errors 字段。

argv：`corepack pnpm codegen`

退出码 0。打印 `codegen: 1 generators`。

argv：`git status --porcelain`

退出码 0。输出为空。第二次 codegen 后没有新增或改动文件。

## typecheck

argv：`corepack pnpm typecheck`

退出码 0。

argv：`corepack pnpm exec tsc --noEmit -p tsconfig.ui.json`

退出码 0。

## eslint

argv：`corepack pnpm exec eslint . --max-warnings 0`

退出码 0。

## pnpm check

argv：`env GATE_BASE=origin/main corepack pnpm check`

退出码 0。format、lint、typecheck、typecheck:core、size、deps、core-tests、license、one-slice、commits、hotspots、pr-size、codegen、G7 `git diff --exit-code` 都跑完。`check-one-slice: 0 feature slice(s)`。`check-pr-size: 399 non-generated lines ("G12")`。G12 打印不因此失败。

## check-docs 与 check-arch-graph

argv：`node tools/check-docs/check.mjs --strict`

退出码 0。findings: 0。

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。

## 全仓 vitest

argv：`corepack pnpm exec vitest run`

第一次退出码 1。Test Files 1 failed | 243 passed（244）。Tests 1 failed | 1212 passed | 3 skipped（1216）。Type Errors no errors。失败文件是 `tools/check-one-slice/slice.test.ts`，用例 `rejects two feature slices and allows one slice ui plus core (G18)`，原因 `Test timed out in 5000ms`，该文件耗时 22147ms。本 PR 没有改这个文件。

按 RULES §4 只重跑失败项。argv：`corepack pnpm exec vitest run tools/check-one-slice/slice.test.ts`

退出码 0。Test Files 1 passed（1）。Tests 1 passed（1）。Duration 340ms。

3 skipped 与仓库既有记录一致：未设 `GITLEAKS_BIN` 且不在 CI 时，`tools/check-secrets/leak.test.ts` 的三条 gitleaks 夹具 skip。本 PR 没有改该文件。

## 相对 main 的路径与行数

argv：`git diff --name-only origin/main...HEAD`

退出码 0。

```
apps/desktop/src/main/ipc/registry.generated.ts
apps/desktop/src/preload/oi.generated.ts
apps/desktop/src/renderer/oi-api.d.ts
apps/desktop/test/parse-capabilities-wiring.test.ts
apps/desktop/test/reading-asset-protocol.test.ts
apps/desktop/test/reading-ipc-wiring.test.ts
packages/contracts/src/ipc/library.ts
packages/contracts/test/ipc-library.test.ts
packages/features/library/test/adapters/library-main.test.ts
```

argv：`git diff --numstat origin/main...HEAD`

退出码 0。

```
92	62	apps/desktop/src/main/ipc/registry.generated.ts
36	20	apps/desktop/src/preload/oi.generated.ts
46	20	apps/desktop/src/renderer/oi-api.d.ts
4	0	apps/desktop/test/parse-capabilities-wiring.test.ts
3	0	apps/desktop/test/reading-asset-protocol.test.ts
3	0	apps/desktop/test/reading-ipc-wiring.test.ts
39	3	packages/contracts/src/ipc/library.ts
59	0	packages/contracts/test/ipc-library.test.ts
9	3	packages/features/library/test/adapters/library-main.test.ts
```

contracts 非生成改动：`library.ts` 39 增 3 删，`ipc-library.test.ts` 59 增，合计未超过 200 行。
