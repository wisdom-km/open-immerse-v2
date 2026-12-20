# PR #293 命令记录

提交：`74e9c70d239709bd106d0c67c20acfab8291256d`

未跑全量 vitest。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/translation/test/core` | 0 | 11 files / 38 tests 通过 |
| `corepack pnpm run typecheck` | 0 | 无类型错误 |
| `corepack pnpm run lint` | 0 | `eslint . --max-warnings 0` |
| `corepack pnpm run check:format` | 0 | Prettier 通过 |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0 / unmapped 0 |

失败与重跑：

1. 首次针对性 vitest：`index.test.ts` 导出名单顺序错误，退出码 1。改正后只重跑该文件，退出码 0。
2. 首次 `typecheck`：`cache-key.test.ts` 公式片段 `writing` 未收窄，退出码 2。改正后重跑 `typecheck` 与该测试文件，退出码 0。
3. 提交 `74e9c70` 后重跑上表五项，退出码均为 0。
