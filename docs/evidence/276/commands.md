# 命令日志

PR #276。实现提交 `c1169b49b3b4f2ac66a29a0191efba3647abbfc8`。基线 official main `13bfc269e506c363573b14c3dd170d6c435d4ace`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`，退出码 0。`corepack pnpm --version` 打印 `10.34.9`，退出码 0。没有跑 Python，没有核对 uv。

下面各条的工作目录是仓库根。退出码是该条命令自己的退出码。交接写 `pnpm` 与 `npx vitest`、`npx tsc`、`npx eslint`。本仓 AGENTS.md 要求 `corepack pnpm`，所以实际 argv 用 `corepack pnpm` 与 `corepack pnpm exec vitest` / `corepack pnpm exec tsc` / `corepack pnpm exec eslint`。本文件在随后的提交。验证发生在实现提交 `c1169b4` 上。

全仓 vitest 由 QA 对同一 tip 只跑一次。作者没有跑全仓 `vitest run`。

## git rev-parse

argv：`git rev-parse origin/main`

退出码 0。打印 `13bfc269e506c363573b14c3dd170d6c435d4ace`。与交接基线相同。

## pnpm install

argv：`corepack pnpm install --frozen-lockfile`

退出码 0。Lockfile is up to date，Already up to date。警告 `Ignored build scripts: esbuild@0.28.2`。`pnpm-lock.yaml` 没有改动。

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

退出码 0。format、lint、typecheck、typecheck:core、size、deps、core-tests、license、one-slice、commits、hotspots、pr-size、codegen、G7 `git diff --exit-code` 都跑完。`check-one-slice: 0 feature slice(s)`。`check-pr-size: 160 non-generated lines ("G12")`。G12 打印不因此失败。`check-file-size` 打印既有文件 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，不因此失败；本 PR 没有改该文件。

## check-docs 与 check-arch-graph

argv：`node tools/check-docs/check.mjs --strict`

退出码 0。findings: 0。

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。undocumented 0，unmapped 0。

## ui-kit vitest

argv：`corepack pnpm exec vitest run packages/ui-kit/test`

退出码 0。Test Files 5 passed (5)。Tests 22 passed (22)。Type Errors no errors。Duration 1.18s。

## 相对 main 的路径与行数

argv：`git diff --name-only origin/main...HEAD`

退出码 0。

```
packages/ui-kit/src/markdown/md-image.tsx
packages/ui-kit/src/markdown/md-link.tsx
packages/ui-kit/test/md-image.test.tsx
packages/ui-kit/test/md-link.test.tsx
```

argv：`git diff --numstat origin/main...HEAD`

退出码 0。

```
20	1	packages/ui-kit/src/markdown/md-image.tsx
3	2	packages/ui-kit/src/markdown/md-link.tsx
94	0	packages/ui-kit/test/md-image.test.tsx
40	0	packages/ui-kit/test/md-link.test.tsx
```
