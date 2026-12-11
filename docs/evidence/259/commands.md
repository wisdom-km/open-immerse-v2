# 命令日志

PR #259。契约代码提交 `9e4adc10039ef9ad63aa60f68f49839492ac856c`。基线 `c84d500a0105a2a89e771b0f12c7b7cda1742a49`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`，`command -v node` 是该目录下的 `node`。本机默认 `/exec-daemon/node` 是 v22.24.0，没有用来跑这些命令。没有跑全量 `pnpm test` 或 `pnpm run check`。

## eslint

argv：`corepack pnpm exec eslint packages/contracts/src/markdown.ts packages/contracts/src/ipc/markdown.ts packages/contracts/src/index.ts packages/contracts/test/markdown.test.ts packages/contracts/test/ipc-markdown.test.ts --max-warnings 0`

退出码 0。嵌套 quote 断言补上之后又对 `packages/contracts/test/ipc-markdown.test.ts` 跑了一次，退出码 0。

## vitest（首跑，三个文件）

argv：`corepack pnpm exec vitest run packages/contracts/test/ipc-markdown.test.ts packages/contracts/test/markdown.test.ts packages/contracts/test/markdown-document.test.ts`

这是首跑。期望文件 3 个。用例 22：`ipc-markdown.test.ts` 12、`markdown.test.ts` 3、`markdown-document.test.ts` 7。

退出码 0。报告 Test Files 6 passed、Tests 44 passed、Type Errors no errors。6 与 44 是这 3 个文件的运行和 typecheck 各计一次（22 × 2）。失败 0，跳过 0。

这次还没有嵌套 quote 的那条运行时断言。

## vitest（只重跑 ipc-markdown）

argv：`corepack pnpm exec vitest run packages/contracts/test/ipc-markdown.test.ts`

补上嵌套 quote 拒绝多余 `path` 的断言之后，只重跑这一个文件。期望用例 12。

退出码 0。报告 Test Files 2 passed、Tests 24 passed、Type Errors no errors。同样是运行加 typecheck 各计一次。失败 0，跳过 0。verbose 列出的 12 个名字都通过。

## codegen

argv：`corepack pnpm run codegen`（展开为 `node tools/codegen/run.mjs`）

退出码 0。输出 `codegen: 1 generators`。

随后：`git diff --exit-code -- apps/desktop/src/preload/oi.generated.ts apps/desktop/src/renderer/oi-api.d.ts apps/desktop/src/main/ipc/registry.generated.ts workers/parser/oi_worker/protocol`

退出码 0。生成文件没有 diff。

## typecheck

argv：`corepack pnpm run typecheck`（展开为 `node tools/typecheck.mjs`，内部是 `tsc --noEmit` 对 `tsconfig.json`、`tsconfig.ui.json`、`apps/desktop/tsconfig.preload.json`）

退出码 0。
