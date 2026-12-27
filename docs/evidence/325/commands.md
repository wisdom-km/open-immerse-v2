# PR #325 命令记录

日期：2026-12-27（Asia/Shanghai）。实现提交 `a90a4e82c8a4ea9e57886c90334076a0ff1bafb1`。基线 `main@44fc219b0faa14da3298e795104a2aa17969e616`。
Node：`/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 在 PATH 前面。`node -v` 为 `v22.23.4`，`corepack pnpm --version` 为 `10.34.9`。未跑全仓 vitest。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm codegen` 连续两次，比较三份生成文件 SHA256 | 0，0 | 第二次与第一次哈希相同，0 漂移 |
| 定向 `vitest run`：contracts 翻译/设置/AI 服务/terms/pdfExtract/reader；desktop 边界与 translation-wiring 等 | 0 | 25 files / 162 tests 通过。Type Errors 无 |
| 定向 `vitest run`：ipc-guard、settings-wiring、reading-production-assembly 等 | 0 | 9 files / 51 tests 通过 |
| `corepack pnpm typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm lint` | 0 | G2，`--max-warnings 0`。第一次失败：`translation-wiring.ts` unnecessary condition；撤回 getBlocks 多余白名单后重跑通过 |
| `corepack pnpm run typecheck:core` | 0 | G14 |
| `corepack pnpm run check:format` | 0 | G1 |
| `corepack pnpm run check:deps` | 0 | 无依赖违规 |
| `corepack pnpm run check:one-slice` | 0 | 0 feature slice(s) |
| `corepack pnpm run check:commits` | 0 | Conventional Commits |
| `corepack pnpm run check` | 0 | 含 G7 codegen 后 `git diff --exit-code`。`check-pr-size` 打印 2564，former hint 600 |
| `node tools/check-docs/check.mjs --strict` | 0 | findings: 0 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD / ARCHITECTURE / RULES 均 match `f8d5d01`；68 path prefixes |
| `corepack pnpm --filter desktop build` | 0 | desktop 构建完成 |

首次 `pnpm codegen` 退出码 1：`ipc schema type`。原因是暴露 `translation.getBlocks` 后生成器遇到 TypeBox `Unknown` 空 schema。补上 codegen `unknown` 与 payload 空 schema 匹配后重跑通过。
