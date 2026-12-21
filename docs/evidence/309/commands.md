# PR #309 命令记录

日期：2026-12-21（Asia/Shanghai）。实现提交 `fb2939ae4eeadd01a3be889290955cd12c32dff4`。基线 `main@28f60b7ae3e7ea841baa1f3eb85118be3f1bdf23`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。按任务说明未跑全量 `vitest`。

## 实现提交

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/contracts` | 0 | 56 files / 314 tests 通过（28 个运行时文件 + 28 个 typecheck 文件）。Type Errors 无。失败 0，跳过 0 |
| `corepack pnpm run typecheck` | 0 | 首次因 `capability-sends.ts` 穷尽 `Record<AiServiceCapability>` 失败；改为 `Partial` 后重跑为 0 |
| `corepack pnpm run typecheck:core` | 0 | G14 |
| `corepack pnpm run lint` | 0 | G2，`--max-warnings 0` |
| `corepack pnpm run check:format` | 0 | 首次 `ipc-terms.test.ts` 未格式化失败；Prettier 后重跑为 0 |
| `corepack pnpm run check:deps` | 0 | no dependency violations found（907 modules，3036 dependencies cruised） |
| `GATE_BASE=main corepack pnpm run check:one-slice` | 0 | 1 feature slice（settings 仅类型收口） |
| `corepack pnpm run check:size` | 0 | 打印既有 `view-menu-gate.ts` 604 行提示，不因此失败 |
| `node tools/check-docs/check.mjs` | 0 | findings: 0 |
| `node tools/check-arch-graph/check.mjs --strict` | 0 | undocumented 0，unmapped 0，index 0 |
| `corepack pnpm run codegen` 后 `git diff --exit-code` | 0 | 新增通道均为 `expose: false`，生成物无漂移 |

`.log` 被仓库忽略，不入库。

## GitHub CI 首轮（`15a2b29692f1005a1c693448c3dc03f6c3feab9b`）

run [50758136609](https://github.com/wisdom-km/open-immerse-v2/actions/runs/50758136609)：`node`、`python-worker`、`worker-health-windows`、`worker-health-macos`、`docs-report` 通过。`desktop-e2e-windows` 失败。

失败用例：`apps/desktop/test/view-menu-wiring.test.ts` › `does not treat a failed startup menu as known`，`Error: Test timed out in 5000ms`（第 265 行）。同文件其余 13 个用例与其余 42 个桌面测试文件通过（298 / 299）。本 PR 未改该测试、`library-wiring.ts` 或任何桌面业务代码。基线 `main@28f60b7` 的同名检查在 run 50751656503 为 success。

本地重跑（Linux，Node 22.23.4）：`corepack pnpm exec vitest run apps/desktop/test/view-menu-wiring.test.ts` 连续 6 次退出码 0，每次 14 通过，该用例约 30ms。`gh run rerun` 因 token 权限返回 `Resource not accessible by integration`，改为提交本记录以重跑 CI。
