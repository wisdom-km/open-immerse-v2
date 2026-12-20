# PR #289 命令记录

日期：2026-12-20（Asia/Shanghai）。契约与门禁先在 `13a2d2bec5ed495545c8c495662a96671a5fd111` 上跑过。其后 CI `node` 在 `59125226c287990778c99ffcc7a0604f136777c3` 失败：全量 vitest 会跑 `tools/compare-spec-bytes/compare.test.ts`，因为 arch 切片已改、manifest 未追加唯一替换。`compare-spec-bytes` 在 CI 里，不在本地 `check` 脚本里。补记提交是 `4a05ceb3057ed51425546370bfb4019f11c09bc4`。残留旧默认值清掉后，又在工作区重跑了下表最后一组命令。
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
| `node tools/compare-spec-bytes/compare.mjs` | 1 | 补 manifest 前：`ARCHITECTURE.md differs at byte 50223` |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | 追加 13 条唯一替换后：PRD / ARCHITECTURE / RULES 均 match `f8d5d01`；68 path prefixes |
| `corepack pnpm exec vitest run tools/compare-spec-bytes/compare.test.ts` | 0 | 14 tests 通过。路径前缀金样与 `docs/evidence/125/link-rewrites.txt` 一致 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | 残留旧默认清掉并再追加 6 条替换后：PRD 201382 bytes、ARCHITECTURE 389206 bytes；68 path prefixes |
| `corepack pnpm exec vitest run tools/compare-spec-bytes/compare.test.ts packages/contracts` | 0 | 55 files / 294 tests 通过。Type Errors 无 |
| `corepack pnpm run typecheck` | 0 | 残留清理后重跑 |
| `corepack pnpm run lint` | 0 | 残留清理后重跑 |
| `corepack pnpm run check:format` | 0 | 残留清理后重跑 |
| `node tools/check-docs/check.mjs` | 0 | findings: 0 |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，unmapped 0 |
