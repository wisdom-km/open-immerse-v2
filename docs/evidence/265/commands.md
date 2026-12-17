# 命令日志

PR #265。实现提交 `903c35549b7af62d0c1f12c654316ae897155e58`，测试提交 `b4d08acd15dc58447dc77f91c307d658b7df952f`。基线 official main `cf60a155ef5f43cb0e2e6ba27cca4df93895d50b`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`command -v node` 是该路径，`node -v` 打印 `v22.23.4`。`corepack pnpm --version` 打印 `10.34.9`。git 不是浅克隆，写本文件时 `git rev-list --count HEAD` 是 184，`git rev-parse --is-shallow-repository` 打印 `false`。磁盘 `/` 可用约 246G，inode 使用约 3%。临时目录是 `/tmp`。没有跑 Python，没有核对 uv。没有再跑 `pnpm install`（`node_modules` 已在）。没有跑全仓 `pnpm test`。

下面各条的工作目录是仓库根，除非另写。退出码是该条命令自己的退出码。

## prettier

argv：`corepack pnpm exec prettier --check packages/features/markdown/src/adapters/markdown-main.ts packages/features/markdown/test/adapters/markdown-main.test.ts`

在 `b4d08ac` 的工作树上跑（两个文件已入库，工作树干净）。退出码 0。打印 `All matched files use Prettier code style!`。

## eslint

argv：`corepack pnpm exec eslint packages/features/markdown/src/adapters/markdown-main.ts packages/features/markdown/test/adapters/markdown-main.test.ts --max-warnings 0`

定稿测试上退出码 0。更早一版用 `| null` 注解不存在的 domain 类型，eslint 报 `@typescript-eslint/no-redundant-type-constituents` 4 条，退出码 1。改成 `null as never` 之后重跑，退出码 0。

## vitest（markdown 公开入口）

argv：`corepack pnpm exec vitest run packages/features/markdown/test/adapters/markdown-main.test.ts`

退出码 0。Test Files 1 passed（1）。Tests 7 passed（7）。Type Errors no errors。失败 0，跳过 0。Vitest 的 typecheck include 不含这个文件，这里的 “Type Errors no errors” 不代替根上的 `typecheck`。

## vitest（markdown 切片）

argv：`corepack pnpm exec vitest run packages/features/markdown`

在 `b4d08ac` 上跑。退出码 0。Test Files 24 passed（24）。Tests 94 passed（94）。Type Errors no errors。失败 0，跳过 0。没有跑全仓 `corepack pnpm test`。

## 构建产物

argv：`corepack pnpm exec tsc -p packages/features/markdown/tsconfig.build.json --pretty false`

退出码 0。`packages/features/markdown/dist/adapters/markdown-main.js` 生成。`.gitignore` 忽略 `dist/`，没有入库。该文件的 `export … from` 只指向 `../application/` 与 `./` 适配器，源文本里没有 `/domain/`。

随后用 Node 从该 `dist` 文件导入。第一次退出码 1：`ERR_MODULE_NOT_FOUND`，缺少 `@oi/contracts/dist/index.js`。本机当时没有 contracts / kernel / platform-node 的构建产物。补跑：

- `corepack pnpm exec tsc -p packages/kernel/tsconfig.build.json --pretty false`，退出码 0
- `corepack pnpm exec tsc -p packages/contracts/tsconfig.build.json --pretty false`，退出码 0
- `corepack pnpm exec tsc -p packages/platform-node/tsconfig.build.json --pretty false`，退出码 0

这三份 `dist` 也未入库。然后再导入 `dist/adapters/markdown-main.js`。退出码 0。打印 11 个值导出（4 个适配器工厂、6 个用例工厂、`markdownMigrationsDirectory`），以及 `{"ok":true,"value":{"canWrite":false}}`，然后 `dist entry ok`。

## typecheck（失败后改正）

argv：`corepack pnpm run typecheck`

第一版类型表面用 `keyof typeof import()`。它不含 type-only 导出，`Equal` 为 `false`。退出码 2。`packages/features/markdown/test/adapters/markdown-main.test.ts(107,9): error TS2322: Type 'true' is not assignable to type 'false'.`

改正后，同一 argv 含在下面的 `pnpm run check` 里，该次 `check` 退出码 0，typecheck 步骤没有再打印错误。

另一次探针：在 `markdown-main.ts` 临时加上 `export type { MdFileFailure } from "../domain/md-file-failure.js"`，再跑 `corepack pnpm exec tsc --noEmit --pretty false --project tsconfig.json`。输出含 `error TS2578: Unused '@ts-expect-error' directive.`。随后 `git checkout --` 该文件，源文本不再含 `domain`。这次探针的退出码不是 0，不记成通过。

## typecheck:core

argv：`corepack pnpm run typecheck:core`

退出码 0。

## check:deps

argv：`corepack pnpm run check:deps`

退出码 0。`no dependency violations found (526 modules, 1666 dependencies cruised)`。没有改 `tools/check-deps/tsconfig.paths.json`。

## arch-graph --strict

argv：`node tools/check-arch-graph/check.mjs --strict`

在 `b4d08ac` 上跑。退出码 0。undocumented 0，planned 12，unmapped 0，index 0。planned 仍是图上有、代码里还没有的边（ADP→PV、ADP→PY、ADP→WC、MAIN→PV、PRE→C、PV→C、PV→K、PV→PN、PY→C、UI→C、UI→UK、WC→C）。没有新的未记录边。

## check-docs

argv：`node tools/check-docs/check.mjs`

本文件入库前，在 `b4d08ac` 上跑。退出码 0。`findings: 0`（links 0，anchors 0，status 0，verbatim 0，tree 0）。

## check

argv：`GATE_BASE=origin/main corepack pnpm run check`

在 `b4d08ac` 上跑。退出码 0。

`check-file-size` 打印 1 个既有文件超过行数提示：`apps/desktop/src/main/view-menu-gate.ts` 604 行。本 PR 没有改它。扫描 617 个源文件。

`check-deps`：no dependency violations found（526 modules，1666 dependencies cruised）。

`check-one-slice`：1 feature slice。

`check-commits`：subjects match Conventional Commits。

`check-hotspots`：line count only。

`check-pr-size`：149 non-generated lines（"G12"）。脚本只打印。

`codegen`：1 generators。随后 `git diff --exit-code` 随 `check` 退出码 0。

## 证据提交上的再跑

同一条 `GATE_BASE=origin/main corepack pnpm run check`，以及 `node tools/check-docs/check.mjs`，跑在证据提交 `628904650405b811c09f23a1ef2bbdafe3f39e75`。`check` 退出码 0。`check-docs` 退出码 0，`findings: 0`。`check-pr-size` 变为 248 non-generated lines，因为算进了本文件。其余与上一节相同：617 个源文件，`check-deps` 仍是 526 modules、1666 dependencies，1 个 feature slice。

补上上一段的提交 `01f9ffdcb58e9ca63ca07707c5867c57aa34717f` 上又跑了这两条。`check` 退出码 0，`check-pr-size` 为 252 non-generated lines。`check-docs` 退出码 0，`findings: 0`。记录这两句的提交没有再跑 `check`。
