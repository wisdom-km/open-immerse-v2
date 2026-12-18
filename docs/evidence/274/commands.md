# 命令日志

PR #274。实现提交 `ae06e68db2bdf779e7ff9ba7423e78722bf50426`。基线 official main `78efb742cda204bc7625b529357736b85fcf2622`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`，退出码 0。`corepack pnpm --version` 打印 `10.34.9`，退出码 0。没有跑 Python，没有核对 uv。

下面各条的工作目录是仓库根。退出码是该条命令自己的退出码。交接写 `pnpm` 与 `npx vitest`、`npx tsc`。本仓 AGENTS.md 要求 `corepack pnpm`，所以实际 argv 用 `corepack pnpm` 与 `corepack pnpm exec vitest` / `corepack pnpm exec tsc`。本文件在随后的提交。验证发生在实现提交 `ae06e68` 上。

## git rev-parse

argv：`git rev-parse origin/main`

退出码 0。打印 `78efb742cda204bc7625b529357736b85fcf2622`。与交接基线相同。

## pnpm install

argv：`corepack pnpm install --frozen-lockfile`

退出码 0。Lockfile is up to date，Already up to date。警告 `Ignored build scripts: esbuild@0.28.2`。`pnpm-lock.yaml` 没有改动。

## codegen 与生成文件

argv：`corepack pnpm codegen`

退出码 0。打印 `codegen: 1 generators`。

argv：`git diff -- apps/desktop/src/preload/oi.generated.ts apps/desktop/src/renderer/oi-api.d.ts apps/desktop/src/main/ipc/registry.generated.ts`

退出码 0。相对 HEAD 没有未提交的差。三个生成文件的改动已在实现提交里。

argv：`corepack pnpm codegen`

退出码 0。打印 `codegen: 1 generators`。

argv：`git status --porcelain`

退出码 0。输出为空。第二次 codegen 后没有新增或改动文件。

## typecheck

argv：`corepack pnpm typecheck`

退出码 0。

argv：`corepack pnpm exec tsc --noEmit -p tsconfig.ui.json`

退出码 0。

argv：`corepack pnpm exec tsc --noEmit -p apps/desktop/tsconfig.preload.json`

退出码 0。

argv：`corepack pnpm exec tsc --noEmit -p tsconfig.core.json`

退出码 0。

## eslint

argv：`corepack pnpm exec eslint . --max-warnings 0`

退出码 0。

## pnpm check

argv：`env GATE_BASE=origin/main corepack pnpm check`

退出码 0。format、lint、typecheck、typecheck:core、size、deps、core-tests、license、one-slice、commits、hotspots、pr-size、codegen、G7 `git diff --exit-code` 都跑完。`check-one-slice: 0 feature slice(s)`。`check-pr-size: 8622 non-generated lines ("G12")`。G12 打印不因此失败。超出 600 的部分几乎全部是 codegen 生成的递归文档类型与 schema。

## check-docs 与 check-arch-graph

argv：`node tools/check-docs/check.mjs --strict`

退出码 0。findings: 0。

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。

## 全仓 vitest

argv：`corepack pnpm exec vitest run`

第一次退出码 1。Test Files 2 failed | 244 passed（246）。Tests 2 failed | 1226 passed | 3 skipped（1231）。Type Errors no errors。失败文件是 `tools/check-one-slice/slice.test.ts` 的 `rejects two feature slices and allows one slice ui plus core (G18)`，以及 `tools/codegen/drift.test.ts` 的 `codegen leaves a diff when generated output drifted (G7)`。原因都是 `Test timed out in 5000ms`。本 PR 没有改这两个文件。

按 RULES §4 只重跑失败项。argv：`corepack pnpm exec vitest run tools/check-one-slice/slice.test.ts tools/codegen/drift.test.ts`

退出码 0。Test Files 2 passed（2）。Tests 2 passed（2）。Duration 618ms。

3 skipped 与仓库既有记录一致：未设 `GITLEAKS_BIN` 且不在 CI 时，`tools/check-secrets/leak.test.ts` 的三条 gitleaks 夹具 skip。本 PR 没有改该文件。

交接稿写 Box 上 `tools/spawn-bin/spawn-bin.test.ts` 的 corepack 路径可能失败。这次全仓 vitest 没有出现该失败。

## 相对 main 的路径与行数

argv：`git diff --name-only origin/main...HEAD`

退出码 0。

```
apps/desktop/src/main/ipc/registry.generated.ts
apps/desktop/src/main/library-wiring.ts
apps/desktop/src/main/markdown-events.ts
apps/desktop/src/main/markdown-ipc.ts
apps/desktop/src/main/markdown-wiring.ts
apps/desktop/src/main/open-target-router.ts
apps/desktop/src/preload/oi.generated.ts
apps/desktop/src/renderer/oi-api.d.ts
apps/desktop/test/ipc-production-assembly.test.ts
apps/desktop/test/ipc-router.test.ts
apps/desktop/test/markdown-events.test.ts
apps/desktop/test/markdown-ipc.test.ts
apps/desktop/test/oi-keys.test.ts
apps/desktop/test/open-target-router.test.ts
apps/desktop/test/reading-command-surface.test.ts
packages/contracts/src/ipc/markdown.ts
packages/contracts/test/ipc-markdown.test.ts
```

argv：`git diff --numstat origin/main...HEAD`

退出码 0。

```
6630	0	apps/desktop/src/main/ipc/registry.generated.ts
29	3	apps/desktop/src/main/library-wiring.ts
94	0	apps/desktop/src/main/markdown-events.ts
341	0	apps/desktop/src/main/markdown-ipc.ts
21	4	apps/desktop/src/main/markdown-wiring.ts
30	0	apps/desktop/src/main/open-target-router.ts
405	0	apps/desktop/src/preload/oi.generated.ts
451	12	apps/desktop/src/renderer/oi-api.d.ts
9	0	apps/desktop/test/ipc-production-assembly.test.ts
16	3	apps/desktop/test/ipc-router.test.ts
91	0	apps/desktop/test/markdown-events.test.ts
395	0	apps/desktop/test/markdown-ipc.test.ts
10	0	apps/desktop/test/oi-keys.test.ts
10	10	apps/desktop/test/open-target-router.test.ts
29	1	apps/desktop/test/reading-command-surface.test.ts
12	12	packages/contracts/src/ipc/markdown.ts
2	2	packages/contracts/test/ipc-markdown.test.ts
```

## isolation e2e 补 `markdown` key

Wisdom 2026-12-19 00:40 Asia/Shanghai 补充授权，已留档 PR #274。只改 `apps/desktop/e2e/isolation.spec.ts:18`，把 `window.oi` 期望 key 清单按字母序加入 `"markdown"`。不删测试。工作目录是仓库根。PATH 前面是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin`。交接写 `pnpm typecheck`。实际也跑了 `pnpm typecheck`，退出码 0。`corepack pnpm typecheck` 退出码 0。

argv：`pnpm typecheck`

退出码 0。

argv：`corepack pnpm typecheck`

退出码 0。

argv：`npx eslint apps/desktop/e2e/isolation.spec.ts --max-warnings 0`

退出码 0。

argv：`git diff --name-only`

退出码 0。打印 `apps/desktop/e2e/isolation.spec.ts`。本文件当时尚未写入本段。

argv：`git diff --name-only origin/main...HEAD`

本条在本补丁提交之后执行。退出码 0。清单相对上一节多了 `apps/desktop/e2e/isolation.spec.ts`。

```
apps/desktop/e2e/isolation.spec.ts
apps/desktop/src/main/ipc/registry.generated.ts
apps/desktop/src/main/library-wiring.ts
apps/desktop/src/main/markdown-events.ts
apps/desktop/src/main/markdown-ipc.ts
apps/desktop/src/main/markdown-wiring.ts
apps/desktop/src/main/open-target-router.ts
apps/desktop/src/preload/oi.generated.ts
apps/desktop/src/renderer/oi-api.d.ts
apps/desktop/test/ipc-production-assembly.test.ts
apps/desktop/test/ipc-router.test.ts
apps/desktop/test/markdown-events.test.ts
apps/desktop/test/markdown-ipc.test.ts
apps/desktop/test/oi-keys.test.ts
apps/desktop/test/open-target-router.test.ts
apps/desktop/test/reading-command-surface.test.ts
docs/evidence/274/commands.md
packages/contracts/src/ipc/markdown.ts
packages/contracts/test/ipc-markdown.test.ts
```
