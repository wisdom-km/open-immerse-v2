# 命令日志

PR #286。实现提交 `6d07f751ddc257655fa01bc83c6ec0dbcaf20a68`。基线 `origin/main` `d5d41fbb03306c1fc99301bb8d2c2f20d76c3368`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。`corepack pnpm --version` 打印 `10.34.9`。没有跑 Python。没有跑全库 `pnpm test`（本单交接禁止）。

下面各条的工作目录是仓库根。验证发生在实现提交 `6d07f75` 上。本文件与同目录日志在随后的提交。

## git rev-parse

argv：`git rev-parse origin/main`

退出码 0。打印 `d5d41fbb03306c1fc99301bb8d2c2f20d76c3368`。

## desktop build

argv：`corepack pnpm --filter desktop build`

退出码 0。写出 `apps/desktop/src/renderer/main.js`、`main.css`，并复制 `katex.min.css`（24793 字节）与 `fonts/`（60 个文件：20 个 `.woff2`、20 个 `.woff`、20 个 `.ttf`）。`katex.min.css` 含 `.katex`、`.katex .msupsub` 与 `url(fonts/KaTeX_Main-Regular.woff2)`。`index.html` 含 `./katex.min.css`。`main.css` 不含 katex 规则。仓库 renderer 根是 `apps/desktop/src/renderer`。日志：`desktop-build.log`。

## oi-app 协议

argv：用构建产物 `apps/desktop/dist/main/protocol-response.js` 对 `apps/desktop/src/renderer` 发 GET。

退出码 0。`index.html`、`katex.min.css`、`main.css`、`fonts/KaTeX_Main-Regular.woff2`、`.woff`、`.ttf` 均为 200。响应 CSP 含 `font-src 'self'` 与 `style-src 'self'`。日志：`protocol-serve.log`。

## 针对性 vitest

argv：`corepack pnpm exec vitest run packages/features/markdown packages/ui-kit apps/desktop/test`

退出码 0。Test Files 78 passed（78）。Tests 429 passed（429）。Type Errors no errors。日志：`targeted-vitest.log`。

## pnpm check

argv：`env GATE_BASE=origin/main corepack pnpm check`

退出码 0。`check-one-slice: 1 feature slice(s)`。`check-pr-size: 511 non-generated lines ("G12")`。`check-file-size` 仍打印既有的 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，本单未改该文件。日志：`pnpm-check.log`。

## 未跑

- 全库 `pnpm test`：交接禁止。
- Windows / Electron 真机打开公式 `.md` 与 5.56 MB 标题密集文件：本环境未做。
