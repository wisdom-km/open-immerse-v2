# 命令日志

PR #267。实现提交 `1acaa0dc4dca882d212ac007c1ace3ff669e3238`。基线 official main `e4afb71436a3930302b3d4560c645ae8c04d04a6`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。`corepack pnpm --version` 打印 `10.34.9`。没有跑 Python，没有核对 uv。没有跑全仓 `pnpm test`，没有跑 `pnpm check`。

下面各条的工作目录是仓库根。退出码是该条命令自己的退出码。实现提交上的命令在 `1acaa0d` 的工作树上跑过。本文件和执行计划步骤 8 的回填在随后的提交。

## pnpm install

argv：`corepack pnpm install --frozen-lockfile`

第一次 vitest 之前工作区没有 `apps/desktop/node_modules/@oi/feature-markdown`。本命令退出码 0。打印 `Lockfile is up to date`、`Already up to date`、`Done in 717ms using pnpm v10.34.9`。`pnpm-lock.yaml` 没有改动。装完后该链接指向 `packages/features/markdown`。

## prettier

argv：`corepack pnpm exec prettier --write apps/desktop/src/main/markdown-asset-protocol.ts apps/desktop/src/main/reading-asset-protocol.ts apps/desktop/src/main/markdown-wiring.ts apps/desktop/src/main/library-wiring.ts apps/desktop/test/markdown-asset-protocol.test.ts apps/desktop/test/reading-asset-protocol.test.ts`

这条和下面第一次 vitest 写在同一条 shell 里，用 `&&` 串起来。prettier 先改写了 `markdown-asset-protocol.ts` 与 `markdown-asset-protocol.test.ts`，其余四个文件打印 unchanged。随后 vitest 失败，整条退出码 1。prettier 本身没有单独的退出码。

之后单独跑：

argv：`corepack pnpm exec prettier --check apps/desktop/src/main/markdown-asset-protocol.ts apps/desktop/src/main/reading-asset-protocol.ts apps/desktop/src/main/markdown-wiring.ts apps/desktop/src/main/library-wiring.ts apps/desktop/test/markdown-asset-protocol.test.ts apps/desktop/test/reading-asset-protocol.test.ts`

在 `1acaa0d` 的内容上跑（当时尚未提交）。退出码 0。打印 `All matched files use Prettier code style!`。

## eslint

argv：`corepack pnpm exec eslint apps/desktop/src/main/markdown-asset-protocol.ts apps/desktop/src/main/reading-asset-protocol.ts apps/desktop/src/main/markdown-wiring.ts apps/desktop/src/main/library-wiring.ts apps/desktop/test/markdown-asset-protocol.test.ts apps/desktop/test/reading-asset-protocol.test.ts --max-warnings 0`

退出码 0。没有告警。

## vitest

argv：`corepack pnpm exec vitest run apps/desktop/test/markdown-asset-protocol.test.ts apps/desktop/test/reading-asset-protocol.test.ts apps/desktop/test/markdown-wiring.test.ts`

第一次退出码 1。三份套件都没收集到用例。报错 `Cannot find package '@oi/feature-markdown/main'`。原因是上面的链接当时还不在。

`pnpm install --frozen-lockfile` 之后同一 argv 重跑。退出码 0。Test Files 3 passed（3）。Tests 31 passed（31）。Type Errors no errors。失败 0，跳过 0。

## typecheck

argv：`corepack pnpm run typecheck`

退出码 0。

argv：`corepack pnpm run typecheck:core`

退出码 0。

## check:deps

argv：`corepack pnpm run check:deps`

退出码 0。打印 `no dependency violations found (533 modules, 1703 dependencies cruised)`。

## arch-graph

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。打印 `undocumented 0`、`planned 12`、`unmapped 0`、`index 0`。没有 `MAIN → DOM`。

## check-docs

argv：`node tools/check-docs/check.mjs`

写入本文件和回填执行计划步骤 8 之前跑过一次。退出码 0。`links`、`anchors`、`status`、`verbatim`、`tree` 都是 0，`findings: 0`。

回填步骤 8 并写入本文件之后，同一 argv 再跑一次。退出码 0。打印仍是 `links: 0`、`anchors: 0`、`status: 0`、`verbatim: 0`、`tree: 0`、`findings: 0`。

## prettier（文档）

argv：`corepack pnpm exec prettier --check docs/evidence/267/commands.md docs/exec-plans/feature-m2-255-md-open-core-plan.md`

退出码 0。打印 `All matched files use Prettier code style!`。纠正本节措辞后再跑一次同一 argv，退出码仍是 0。

## PR 体积与提交检查

在文档提交 `17b631c264d377f2e87ea0028c64caaa9fb92fc6` 上跑。这三条不在实现提交里。

argv：`GATE_BASE=origin/main node tools/check-pr-size/check.mjs`

退出码 0。打印 `check-pr-size: 843 non-generated lines ("G12")` 与 `check-pr-size: former hint 600`。门禁只打印，不以这个数字失败。PR 描述里有一行 `G12:`。

argv：`node tools/check-commits/check.mjs --base origin/main`

退出码 0。打印 `check-commits: subjects match Conventional Commits`。

argv：`node tools/check-one-slice/check.mjs --base origin/main`

退出码 0。打印 `check-one-slice: 0 feature slice(s)`。没有改 `packages/features/*/src`。
