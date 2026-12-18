# 命令日志

PR #278。实现提交 `f22aeea6abfae5f333678d0e7324c4af01e87407`。基线 official main `13bfc269e506c363573b14c3dd170d6c435d4ace`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。`corepack pnpm --version` 打印 `10.34.9`。没有跑 Python。

下面各条的工作目录是仓库根。交接写 `pnpm` 与 `npx vitest`、`npx tsc`、`npx eslint`。本仓 AGENTS.md 要求 `corepack pnpm`，所以实际 argv 用 `corepack pnpm` 与 `corepack pnpm exec vitest` / `tsc` / `eslint`。验证发生在实现提交 `f22aeea` 上。本文件在随后的提交。

全仓 vitest 按交接由 QA 对同一 tip 只跑一次，本单不重复跑全量。

## git rev-parse

argv：`git rev-parse origin/main`

退出码 0。打印 `13bfc269e506c363573b14c3dd170d6c435d4ace`。与交接基线相同。

## pnpm install

argv：`corepack pnpm install --frozen-lockfile`

退出码 0。Lockfile is up to date。Already up to date。

## typecheck

argv：`corepack pnpm typecheck`

退出码 0。

argv：`corepack pnpm exec tsc --noEmit -p tsconfig.ui.json`

退出码 0。

## CSS 引入探测（未提交探测文件）

在 `packages/features/markdown/src/ui/_css-import-probe.ts` 临时写入 `import "./markdown-reader.css"` 后：

argv：`corepack pnpm exec tsc --noEmit -p tsconfig.ui.json`

退出码 2。报错：`TS2882: Cannot find module or type declarations for side-effect import of './markdown-reader.css'`。探测文件已删除。因此组件不 import CSS。

## eslint

argv：`corepack pnpm exec eslint . --max-warnings 0`

退出码 0。为让新建 markdown UI 文件进入 `allowDefaultProject`，本 PR 改了 `eslint.config.js`：补四条路径，并把默认项目文件上限从 92 调到 108。

## pnpm check

argv：`env GATE_BASE=origin/main corepack pnpm check`

退出码 0。`check-one-slice: 1 feature slice(s)`。`check-pr-size: 976 non-generated lines ("G12")`。G12 打印不因此失败。

## check-docs 与 check-arch-graph

argv：`node tools/check-docs/check.mjs --strict`

退出码 0。findings: 0。

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。

## markdown UI 测试

argv：`corepack pnpm exec vitest run packages/features/markdown/test/ui`

退出码 0。Test Files 3 passed（3）。Tests 13 passed（13）。Type Errors no errors。

提交前该命令曾失败 1 条：测试把定稿句「无法按 UTF-8 读取这个文件」中的数字判为违规。已改为允许 `UTF-8` 中的编码数字。失败发生在实现提交之前。提交后的这次运行通过。

## 相对 main 的路径与行数

argv：`git diff --name-only origin/main...HEAD`

退出码 0。当时 HEAD 是实现提交 `f22aeea`，尚未包含本证据文件。

```
eslint.config.js
packages/features/markdown/package.json
packages/features/markdown/src/ui/editor-slot.tsx
packages/features/markdown/src/ui/external-link-dialog.tsx
packages/features/markdown/src/ui/index.ts
packages/features/markdown/src/ui/markdown-body.tsx
packages/features/markdown/src/ui/markdown-copy.ts
packages/features/markdown/src/ui/markdown-open-error-copy.ts
packages/features/markdown/src/ui/markdown-outline.tsx
packages/features/markdown/src/ui/markdown-overflow-menu.tsx
packages/features/markdown/src/ui/markdown-reader-screen.tsx
packages/features/markdown/src/ui/markdown-reader-view.ts
packages/features/markdown/src/ui/markdown-reader.css
packages/features/markdown/src/ui/markdown-status.tsx
packages/features/markdown/src/ui/markdown-top-bar.tsx
packages/features/markdown/src/ui/resolve-link.ts
packages/features/markdown/test/ui/markdown-open-error-copy.test.ts
packages/features/markdown/test/ui/markdown-reader-screen.test.tsx
packages/features/markdown/test/ui/resolve-link.test.ts
pnpm-lock.yaml
```

argv：`git diff --numstat origin/main...HEAD`

退出码 0。

```
5	1	eslint.config.js
7	0	packages/features/markdown/package.json
6	0	packages/features/markdown/src/ui/editor-slot.tsx
94	0	packages/features/markdown/src/ui/external-link-dialog.tsx
15	0	packages/features/markdown/src/ui/index.ts
31	0	packages/features/markdown/src/ui/markdown-body.tsx
11	0	packages/features/markdown/src/ui/markdown-copy.ts
27	0	packages/features/markdown/src/ui/markdown-open-error-copy.ts
32	0	packages/features/markdown/src/ui/markdown-outline.tsx
16	0	packages/features/markdown/src/ui/markdown-overflow-menu.tsx
134	0	packages/features/markdown/src/ui/markdown-reader-screen.tsx
25	0	packages/features/markdown/src/ui/markdown-reader-view.ts
120	0	packages/features/markdown/src/ui/markdown-reader.css
72	0	packages/features/markdown/src/ui/markdown-status.tsx
32	0	packages/features/markdown/src/ui/markdown-top-bar.tsx
12	0	packages/features/markdown/src/ui/resolve-link.ts
46	0	packages/features/markdown/test/ui/markdown-open-error-copy.test.ts
267	0	packages/features/markdown/test/ui/markdown-reader-screen.test.tsx
23	0	packages/features/markdown/test/ui/resolve-link.test.ts
9	0	pnpm-lock.yaml
```
