# 命令日志

PR #266。实现提交 `cc44c20c7078e27576a5fba132e66f74b9ff0c05`。基线 official main `1de49e3e0406eb517046295aabbdb6f43903dfe9`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`command -v node` 是该路径，`node -v` 打印 `v22.23.4`。`corepack pnpm --version` 打印 `10.34.9`。git 不是浅克隆，写本文件时 `git rev-list --count HEAD` 是 184（实现提交），`git rev-parse --is-shallow-repository` 打印 `false`。没有跑 Python，没有核对 uv。没有跑全仓 `pnpm test`，没有跑 `pnpm check`。

下面各条的工作目录是仓库根。退出码是该条命令自己的退出码。命令都在实现提交的工作树上跑过；prettier 与 PR 体积是在 `cc44c20` 干净工作树上再跑的。

## pnpm install

argv：`corepack pnpm install`

退出码 0。打印 `Already up to date`、`Done in 2s`。随后 `pnpm-lock.yaml` 的 `apps/desktop` importer 增加 `@oi/feature-markdown: workspace:*` → `link:../../packages/features/markdown`。

## prettier

argv：`corepack pnpm exec prettier --check apps/desktop/src/main/markdown-wiring.ts apps/desktop/src/main/open-target-router.ts apps/desktop/src/main/library-wiring.ts apps/desktop/test/markdown-wiring.test.ts apps/desktop/test/open-target-router.test.ts apps/desktop/package.json tools/check-deps/tsconfig.paths.json`

在 `cc44c20` 上跑。退出码 0。打印 `All matched files use Prettier code style!`。

更早一次 `prettier --write` 改过 `open-target-router.ts`、`library-wiring.ts` 与 `open-target-router.test.ts`，退出码 0。`markdown-wiring.ts` 那次没有被改写。

## eslint

argv：`corepack pnpm exec eslint apps/desktop/src/main/markdown-wiring.ts apps/desktop/src/main/open-target-router.ts apps/desktop/src/main/library-wiring.ts apps/desktop/test/open-target-router.test.ts apps/desktop/test/markdown-wiring.test.ts --max-warnings 0`

第一次退出码 1。`open-target-router.test.ts` 的 `Number(row?.n ?? 0)` 触发 `@typescript-eslint/no-unnecessary-type-conversion`。去掉 `Number()` 后同一 argv 重跑，退出码 0。这次通过与下面第一组 vitest 在同一条 shell 里，用 `&&` 串起来，整条退出码 0。

## vitest（分流与既有打开）

argv：`corepack pnpm exec vitest run apps/desktop/test/open-target-router.test.ts apps/desktop/test/markdown-wiring.test.ts apps/desktop/test/open-document-wiring.test.ts apps/desktop/test/library-command-map.test.ts apps/desktop/test/parse-capabilities-wiring.test.ts`

退出码 0。Test Files 5 passed（5）。Tests 21 passed（21）。Type Errors no errors。失败 0，跳过 0。

## vitest（既有桌面接线）

argv：`corepack pnpm exec vitest run apps/desktop/test/view-menu-wiring.test.ts apps/desktop/test/reading-asset-protocol.test.ts apps/desktop/test/reading-ipc-wiring.test.ts`

退出码 0。Test Files 3 passed（3）。Tests 34 passed（34）。Type Errors no errors。失败 0，跳过 0。

## typecheck

argv：`corepack pnpm run typecheck`

退出码 0。

argv：`corepack pnpm run typecheck:core`

退出码 0。

## check:deps

argv：`corepack pnpm run check:deps`

退出码 0。打印 `no dependency violations found (531 modules, 1689 dependencies cruised)`。

## arch-graph

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。打印 `undocumented 0`、`planned 12`、`unmapped 0`、`index 0`。没有 `MAIN → DOM`。

## check-docs

argv：`node tools/check-docs/check.mjs`

第一次退出码 0。`links`、`anchors`、`status`、`verbatim`、`tree` 都是 0，`findings: 0`。这一次在写入本文件和回填执行计划步骤 7 之前。

回填步骤 7 并写入本文件之后，同一 argv 再跑一次。退出码 0。打印仍是 `links: 0`、`anchors: 0`、`status: 0`、`verbatim: 0`、`tree: 0`、`findings: 0`。

## PR 体积

argv：`node tools/check-pr-size/check.mjs --base origin/main`

在 `cc44c20` 上跑。退出码 0。打印 `check-pr-size: 1014 non-generated lines ("G12")` 与 `check-pr-size: former hint 600`。门禁只打印，不以这个数字失败。
