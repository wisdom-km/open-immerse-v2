# 命令日志

PR #282。实现提交 `500c065acc7c119b79a0d0525b28212714694e0d`。基线 official main `3ee7e923d5524e545b95cbd936faae3f73bc4a91`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。`corepack pnpm --version` 打印 `10.34.9`。没有跑 Python。开工时 `git fetch origin main` 之后 `origin/main` 仍是 `3ee7e923d5524e545b95cbd936faae3f73bc4a91`，与交接基线相同。

下面各条的工作目录是仓库根。交接写 `pnpm` 与 `npx vitest`、`npx tsc`、`npx eslint`。本仓 AGENTS.md 要求 `corepack pnpm`，所以实际 argv 用 `corepack pnpm` 与 `corepack pnpm exec vitest` / `tsc` / `eslint`。验证发生在实现提交 `500c065` 上。本文件在随后的提交。

全仓 vitest 按交接由 QA 对同一 tip 只跑一次，本单不重复跑全量。

## git rev-parse

argv：`git rev-parse origin/main`

退出码 0。打印 `3ee7e923d5524e545b95cbd936faae3f73bc4a91`。

## pnpm install

argv：`corepack pnpm install --frozen-lockfile`

退出码 0。Lockfile is up to date。Already up to date。警告 `Ignored build scripts: esbuild@0.28.2`。`pnpm-lock.yaml` 没有改动。

## codegen 与生成物

argv：`corepack pnpm codegen`

退出码 0。`codegen: 1 generators`。

argv：`git diff --exit-code`

提交前工作区有未提交改动，退出码 1。实现提交 `500c065` 之后重跑，退出码 0。

## typecheck

argv：`corepack pnpm typecheck`

退出码 0。

argv：`corepack pnpm exec tsc --noEmit -p tsconfig.ui.json`

退出码 0。

新建桌面 UI 测试若不按 `shell.test.ts` 从根 `tsconfig.json` 排除并加入 `tsconfig.ui.json`，根 tsc 会报缺少 DOM。本 PR 按该既有写法收录了这两个测试文件。

## eslint

argv：`corepack pnpm exec eslint . --max-warnings 0`

退出码 0。为让新建桌面 UI 测试进入与 `shell.test.ts` 相同的默认项目名单，本 PR 在 `eslint.config.js` 的 `allowDefaultProject` 补了两行。没有改上限 108。

## pnpm check

提交前 argv：`env GATE_BASE=origin/main corepack pnpm check`

退出码 1。停在 G7：`git diff --exit-code` 看到未提交改动。前面的 format、lint、typecheck、deps 已通过。

实现提交 `500c065` 之后重跑同一 argv。退出码 0。`check-one-slice: 1 feature slice(s)`。`check-pr-size: 1532 non-generated lines ("G12")`。G12 打印不因此失败。`check-file-size` 仍打印既有的 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，本单未改该文件。

## check-docs 与 check-arch-graph

argv：`node tools/check-docs/check.mjs --strict`

退出码 0。findings: 0。

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。undocumented 0。unmapped 0。

## check:deps

argv：`corepack pnpm check:deps`

退出码 0。no dependency violations found。

## desktop build 与 CSS

argv：`corepack pnpm --filter desktop build`

退出码 0。esbuild 写出 `apps/desktop/src/renderer/main.css`，2840 字节。文件含 `oi-md-reader` 规则。`main.css` 已加入 `.gitignore`，不入库。

## 桌面与文献库测试

argv：`corepack pnpm exec vitest run apps/desktop/test`

首跑退出码 1。Test Files 2 failed | 37 passed（39）。Tests 3 failed | 271 passed（274）。失败是测试断言：阅读打开后仍能查到文献库标题「最近」；设置打开后 heading 被 hidden 藏起；⋯ 同时出现在文献库行与阅读顶栏。修正断言后重跑。

提交 `500c065` 上再跑同一 argv。退出码 0。Test Files 39 passed（39）。Tests 274 passed（274）。

argv：`corepack pnpm exec vitest run packages/features/library/test/ui`

退出码 0。Test Files 1 passed（1）。Tests 26 passed（26）。

## 文件清单

argv：`git diff --name-only origin/main...HEAD`

退出码 0。实现提交上的路径：

- `.gitignore`
- `apps/desktop/src/renderer/css-modules.d.ts`
- `apps/desktop/src/renderer/index.html`
- `apps/desktop/src/renderer/library-scene.ts`
- `apps/desktop/src/renderer/main.tsx`
- `apps/desktop/src/renderer/markdown-client.ts`
- `apps/desktop/src/renderer/markdown-shell.tsx`
- `apps/desktop/src/renderer/markdown-view-model.ts`
- `apps/desktop/src/renderer/reader-view-report.ts`
- `apps/desktop/src/renderer/shell.tsx`
- `apps/desktop/src/renderer/use-markdown-reader.ts`
- `apps/desktop/src/renderer/use-markdown-recent.ts`
- `apps/desktop/test/markdown-reader-flow.test.ts`
- `apps/desktop/test/markdown-shell.test.ts`
- `apps/desktop/test/shell.test.ts`
- `eslint.config.js`
- `packages/features/library/src/ui/library-app.tsx`
- `packages/features/library/src/ui/screen-io.ts`
- `packages/features/library/src/ui/use-library-screen.ts`
- `packages/features/library/test/ui/library-screen.test.tsx`
- `tsconfig.json`
- `tsconfig.ui.json`

argv：`git diff --numstat origin/main...HEAD`

退出码 0。`shell.tsx` 为 39 增 82 删。

argv：`wc -l apps/desktop/src/renderer/shell.tsx apps/desktop/src/renderer/markdown-*.ts*`

退出码 0。`shell.tsx` 223 行。`markdown-client.ts` 156 行。`markdown-shell.tsx` 49 行。`markdown-view-model.ts` 59 行。

## Loom 走查三项修正

验证提交 `a60079f4f7912f93eb041fb60f4bc7722bb907b6`。当时 `origin/main` 为 `f32190d0f54183d5c127bb91c175a9ff8af735a6`。未跑全仓 vitest。

argv：`corepack pnpm typecheck`

退出码 0。

argv：`corepack pnpm exec tsc --noEmit -p tsconfig.ui.json`

退出码 0。

argv：`corepack pnpm exec eslint . --max-warnings 0`

退出码 0。

argv：`env GATE_BASE=origin/main corepack pnpm check`

退出码 0。`check-one-slice: 1 feature slice(s)`。`check-pr-size: 1704 non-generated lines ("G12")`。

argv：`corepack pnpm --filter desktop build`

退出码 0。`apps/desktop/src/renderer/main.css` 3089 字节。同时含 `.oi-md-reader` 与 `.oi-md-shell`；`.oi-md-shell` 含 `position: fixed`；`.oi-md-shell[hidden]` 含 `display: none`。

argv：`corepack pnpm exec vitest run apps/desktop/test`

退出码 0。Test Files 39 passed（39）。Tests 274 passed（274）。

argv：`corepack pnpm exec vitest run packages/features/library/test/ui`

退出码 0。Test Files 1 passed（1）。Tests 26 passed（26）。

argv：`wc -l apps/desktop/src/renderer/shell.tsx`

退出码 0。`shell.tsx` 230 行。
