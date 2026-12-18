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

## CI node 失败与失败项重跑

GitHub Actions `CI / node` 在 `9e2228b8b905cfe65a1ec67e99c4ba74ac72c846` 上失败。全仓 vitest：Test Files 2 failed | 247 passed（249）。Tests 2 failed | 1242 passed（1244）。

失败 1：`packages/features/markdown/test/adapters/markdown-main.test.ts` 的 `publishes ./main when the package export map is read`。断言仍锁 `[ ".", "./main" ]`，本 PR 按交接给 `package.json` 增加了 `./ui`。

失败 2：`tools/check-arch-graph/check.test.ts` 的 `exits 0 against the repository graph and prints the four counts`。断言仍锁 `planned 12`。markdown UI 引用 `@oi/contracts` 后，`UI→C` 不再是 planned，计数变为 11。`node tools/check-arch-graph/check.mjs --strict` 本身退出码仍是 0。

按 RULES §4 只重跑失败项。修正后：

argv：`corepack pnpm exec vitest run packages/features/markdown/test/adapters/markdown-main.test.ts tools/check-arch-graph/check.test.ts`

退出码 0。Test Files 2 passed（2）。Tests 15 passed（15）。

## Loom 走查 4 处必改与同步 main

Wisdom 已批准白名单放宽（PR #278 评论 7849633119）。本轮按 Loom 源码级走查补齐 4 处必改，并做两处可选小改。先普通 merge `origin/main` `dda3c47e0710b478245a3921356299872d631a32`，merge 提交 `7ddfefaa3c81452d42e6a18abc87dc7ec4eca1bc`。未 force push。未改 `shell.tsx`、`slots.ts`、`contracts`、`ui-kit`。

验证发生在走查修复的工作区，尚未包含本段写入后的证据提交。按本轮要求只跑定向命令，没有跑全仓 vitest、`pnpm check`、`pnpm typecheck`。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `git fetch origin main` 然后 `git rev-parse origin/main` | 0 | `dda3c47e0710b478245a3921356299872d631a32` |
| `git merge --no-ff origin/main` | 0 | ort 策略，无冲突 |
| `corepack pnpm exec vitest run packages/features/markdown/test/ui packages/features/markdown/test/adapters/markdown-main.test.ts tools/check-arch-graph/check.test.ts` | 0 | Test Files 5 passed（5）。Tests 28 passed（28） |
| `corepack pnpm exec tsc --noEmit -p tsconfig.ui.json` | 0 | 无类型错误 |
| `corepack pnpm exec eslint --max-warnings 0` 改动的 `.ts` / `.tsx` | 0 | 无 warning |
| `corepack pnpm run check:deps` | 0 | 565 modules，1807 dependencies，no violations |

定向测试覆盖：⋯ 菜单 `summary` 的 `aria-label` 与 `title` 为「更多操作」；S-E `dialog` 的 `aria-label` 为「打开外部链接」，`aria-describedby` 指向 URL 段落。

## CI node 在 ce49b7b 失败与同步 T3-5

GitHub Actions `CI / node` 在 `ce49b7bb2be0c1b9da097d70f1f5d21075c0c1d5` 上失败。失败步骤是 `pnpm check` 里的 ESLint：`packages/features/markdown/src/ui/markdown-copy.ts` 报 Parsing error，称该文件不在 `parserOptions.project` 的 TSConfig 里。同一提交树在本地 `eslint . --max-warnings 0` 与 `pnpm run lint` 退出码都是 0。`eslint.config.js` 仍把 markdown UI 列在 `allowDefaultProject`。

其后 `origin/main` 前进到 `8b3c412cf570da8517c86ffcb9a320d0fd515cc9`（T3-5，`MdLink` 改为 `button[data-md-link]`，`MdImage` 增加 `data-md-image-placeholder`）。普通 merge，merge 提交 `03131301bf292c4958010c5089aa52b719c9b44c`。未 force push。未改 `shell.tsx`、`slots.ts`、`contracts`、`ui-kit`。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `git fetch origin main` 然后 `git rev-parse origin/main` | 0 | `8b3c412cf570da8517c86ffcb9a320d0fd515cc9` |
| `git merge --no-ff origin/main` | 0 | ort 策略，无冲突 |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 含 `eslint . --max-warnings 0` |
| `corepack pnpm exec tsc --noEmit -p tsconfig.ui.json` | 0 | 无类型错误 |
| `corepack pnpm exec vitest run packages/features/markdown/test/ui packages/features/markdown/test/adapters/markdown-main.test.ts tools/check-arch-graph/check.test.ts` | 0 | Test Files 5 passed（5）。Tests 28 passed（28） |
| `node tools/check-arch-graph/check.mjs --strict` | 0 | planned 11 |

## G2 解析错误复查（ce49b7b / run 50360903470）

CI 日志里 `parserOptions.project` 后面没有列出任何 TSConfig。这与 typescript-eslint 8.72.1 在启用 `projectService` 时的报错路径一致：`parseSettings.projects` 为空，默认项目 Program 里找不到该文件时，仍走 `createProjectProgramError`，文案却写成 `parserOptions.project`。

本地核对：

- 根 `tsconfig.json` 排除 `packages/features/**/src/ui/**`。`tsc -p tsconfig.ui.json --listFilesOnly` 含 `markdown-copy.ts`。
- `eslint.config.js` 仍把 `packages/features/markdown/src/ui/*.ts` 列在 `allowDefaultProject`，`defaultProject` 仍是 `tsconfig.ui.json`。未改 `tsconfig.ui.json`、`tsconfig.json`。
- 对 `markdown-copy.ts` 打开 project service 时 `configFileName` 为 `undefined`，随后找到默认项目 Program。全仓 lint 时 `configFileName: undefined` 的文件数是 108，等于当前上限 108。
- 失败提交 `ce49b7b` 与 CI 当时检出的 merge 提交 `fff6cb8` 树相同。把工作区切到 `ce49b7b` 后 `eslint . --max-warnings 0` 退出码 0，再切回本分支。
- `origin/main` 仍是 `8b3c412cf570da8517c86ffcb9a320d0fd515cc9`，已在 merge 提交 `0313130` 中，本轮不再 merge。
- 当前 HEAD `6a557c4` 的 GitHub `CI / node`（run `50363931125`）里 `Check` 已通过，其中 `eslint . --max-warnings 0` 之后进入 `typecheck`。

这次没有改 ESLint / TSConfig。本地未能复现 `ce49b7b` 的 Parsing error。

验证发生在 `6a557c4` 工作区，随后才写本段。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `git rev-parse origin/main` | 0 | `8b3c412cf570da8517c86ffcb9a320d0fd515cc9` |
| 在 `ce49b7b` 上 `corepack pnpm exec eslint . --max-warnings 0` | 0 | 无 Parsing error |
| `corepack pnpm run lint` | 0 | G2 |
| `corepack pnpm run typecheck` | 0 | 含 `tsconfig.json`、`tsconfig.ui.json`、preload |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 含 G2；G4 打印 `view-menu-gate.ts` 604 行提示，不因此失败 |

## G2 解析错误修复（6ab3f43 再失败后）

`6ab3f4335b08bff32043a775fc92665e0ddb81fd` 的 GitHub `CI / node`（run `50365142930`）再次在 `markdown-copy.ts` 上报同一条 Parsing error。随后 Wisdom 把 `origin/main` `03669a3` merge 进本分支，提交 `cc7a0b3`。该提交的 `CI / node`（run `50366644528`）`Check` 通过。同一错误在 `ce49b7b` 与 `6ab3f43` 出现，在 `6a557c4` 与 `cc7a0b3` 未出现。

本地后来复现到同一条文案。命令：

```
corepack pnpm exec eslint --max-warnings 0 \
  packages/features/markdown/src/ui/external-link-dialog.tsx \
  packages/features/markdown/src/ui/index.ts \
  packages/features/markdown/src/ui/markdown-body.tsx \
  packages/features/markdown/src/ui/markdown-copy.ts
```

该顺序第一次退出码 1，报 `markdown-copy.ts` 的 Parsing error。同一命令随后多次退出码 0。全仓 `eslint .` 在修复前本地仍多次退出码 0。失败原因是 `projectService` 给 `markdown-copy.ts` 的默认项目 Program 偶发不含该文件；`tsconfig.ui.json` 本身已收录它。未改 `tsconfig.ui.json`、`tsconfig.json`。

普通 merge `origin/main` `1c3bb5f4d0f11d8b5ffdbd828fd6ceceba72fc44`（T3-3），merge 提交 `4ebf08a7858ca0048fae0931240e108d05fb1ebc`。未 rebase，未 force push。merge 后、改 ESLint 前，`eslint . --max-warnings 0` 退出码 1，报默认项目匹配文件超过 108。T3-3 新增了 `library-recent.tsx` 与 `markdown-recent-list.tsx`。

修复提交 `9b410c7`：`eslint.config.js` 对 `packages/features/markdown/src/ui/*.{ts,tsx}` 与 `packages/features/markdown/test/ui/*.{ts,tsx}` 关闭 `projectService`，改用 `parserOptions.project: "./tsconfig.ui.json"`。上限仍是 108。验证发生在 `9b410c7`，随后才写本段。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `git fetch origin main` 然后 `git rev-parse origin/main` | 0 | `1c3bb5f4d0f11d8b5ffdbd828fd6ceceba72fc44` |
| `git merge --no-ff origin/main` | 0 | ort 策略，无冲突 |
| merge 后、改 ESLint 前 `corepack pnpm exec eslint . --max-warnings 0` | 1 | Too many files (>108) |
| 修复后上述四文件顺序 `eslint` 连续 10 次 | 0 | 无 Parsing error |
| `corepack pnpm run lint` | 0 | G2 |
| `corepack pnpm run typecheck` | 0 | 含 `tsconfig.json`、`tsconfig.ui.json`、preload |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 含 G2；G4 打印 `view-menu-gate.ts` 604 行提示；G12 打印 1264 行，不因此失败 |

工作区未提交时跑过一次 `check`，G7 因 `eslint.config.js` 未提交退出码 1。提交 `9b410c7` 后重跑，退出码 0。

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
