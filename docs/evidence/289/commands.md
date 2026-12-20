# PR #289 命令记录

日期：2026-12-20（Asia/Shanghai）。提交：`13a2d2bec5ed495545c8c495662a96671a5fd111`。
Node：`/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 在 PATH 前面。未跑全量 `vitest`。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/contracts` | 0 | 54 files / 280 tests 通过。Type Errors 无 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run typecheck:core` | 0 | G14 |
| `corepack pnpm run check:format` | 0 | G1 |
| `corepack pnpm run lint` | 0 | G2，`--max-warnings 0` |
| `corepack pnpm run check:size` | 0 | 打印既有 `view-menu-gate.ts` 604 > 600，不失败 |
| `corepack pnpm run check:deps` | 0 | 无依赖违规 |
| `corepack pnpm run check:core-tests` | 0 | core 测试留在 node 项目 |
| `corepack pnpm run check` | 0 | 含 G7 codegen 后 `git diff --exit-code` |
| `node tools/check-docs/check.mjs` | 0 | findings: 0 |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，unmapped 0 |
| `corepack pnpm run check:pr-size` | 0 | 1519 non-generated lines，former hint 600 |
| `corepack pnpm run codegen` | 0 | preload / protocol 无 diff |
