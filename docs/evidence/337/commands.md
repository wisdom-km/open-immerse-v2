# PR #337 命令记录

测试提交是 `8a60e48d6f0d245470fb91c6777d49e92894e917`（`test(term-extraction): 让状态夹具的 variants 满足可变数组类型`）。基线 `origin/main` 是 `497153a650d7184da153e61b003b60c13629e6e3`。本文件是其后的证据提交。

钉住的 Node 是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。`corepack pnpm --version` 打印 `10.34.9`。工作目录是仓库根。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。没有写密钥。

## `8a60e48` 上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 1 feature slice(s)`。`check-pr-size: 582 non-generated lines ("G12")`。codegen 后工作区干净，G7 `git diff --exit-code` 无输出。`check-file-size` 打印既有的 `apps/desktop/src/main/library-wiring.ts: 604 lines > 600` 与 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，不因此失败 |
| `corepack pnpm test` | 1 | 398 个文件：397 passed / 1 failed。2143 个用例：2139 passed / 1 failed / 3 skipped。失败是 `tools/check-one-slice/slice.test.ts` > `still rejects scan-detect fixtures that omit the worker side (G18)`，`Test timed out in 5000ms`。3 个跳过是本机未设置 `GITLEAKS_BIN` 时 `tools/check-secrets/leak.test.ts` 的 G9 detect |

## 失败项重跑

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec vitest run tools/check-one-slice/slice.test.ts` | 1 | 仍超时 |
| 再跑同一文件 | 1 | 3 failed / 7 passed，仍是 5000ms 超时 |
| 同一文件 `--testTimeout=30000` | 0 | 10 passed。未改仓库超时配置 |
| 空闲后再跑默认超时，`--reporter=verbose` | 1 | 2 failed / 8 passed。通过用例约 66–222ms；超时用例实际耗时 6365ms 与 22903ms |
| 同一文件，进程环境关闭 `commit.gpgsign` | 0 | 10 passed，1.22s。这不是官方全量 `pnpm test` 通过 |

诊断：本机 `commit.gpgsign=true`。20 次临时仓库签名提交中位数 25.7ms，但出现 17844.9ms 与 11715.7ms 卡住。关闭签名后 20 次最大 10.5ms。G18 夹具测试会在临时仓库里 `git commit`，因此会撞上 Vitest 默认 5000ms。按 RULES §4，同一 tip 的全量只跑一次，没有把全量改记成通过。

## 日志

- `check.log`：`8a60e48` 上的 `GATE_BASE=origin/main corepack pnpm run check`
- `test.log`：同一提交上的全量 `corepack pnpm test`
- `test-one-slice-unsigned.log`：失败文件在关闭签名后的重跑
