# PR #248 命令记录

测试提交是 `a786f96ea48b40b68b056afa8ca0ad07d17df9e2`（`feat(reader): 对照和译文空态显示未配置降级句`），tree `af0e10926df322109f6df5bf441c9507691f8dbf`。父提交 `4bde4bb78cf250cd64589dda115d2bb1ef9f6f58`。本文件是其后的证据提交，没有再跑这些命令。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。没有跑全库 `pnpm test`，没有跑 `pnpm run check`。没有按 Ctrl+1 / ⌘1。没有改显示设置。没有把高对比写成通过。没有写密钥。

跑 e2e 前，已锁定的 `electron@45.2.1` 的 `install.js` 退出码 0。没有新增依赖，没有改锁文件。然后在 `apps/desktop` 执行 `corepack pnpm run build`，退出码 0。

## a786f96 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/reader/test/ui/parse-degrade-copy.test.ts packages/features/reader/test/ui/parse-degrade-hint.test.tsx packages/features/reader/test/ui/view-mode-empty.test.tsx packages/features/reader/test/ui/view-mode-panes.test.tsx packages/features/reader/test/ui/reader-screen.test.tsx packages/features/reader/test/ui/open-reading.test.ts packages/features/reader/test/ui/failed-read-leave.test.tsx` | 0 | 7 files，48 passed |
| `corepack pnpm exec eslint --max-warnings 0` 本笔改过的 ts/tsx | 0 | 去掉多余 `??` 之后通过。第一次 5 条 `no-unnecessary-condition`，只改测试里的 `??` |
| `corepack pnpm run typecheck` | 0 | 无类型错误 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 36 段、ARCHITECTURE.md 66 段、RULES.md 跨度对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe` |
| `node tools/check-docs/check.mjs` | 0 | findings 0 |
| `corepack pnpm exec playwright test e2e/parse-degrade-hint.spec.ts` | 0 | 工作目录 `apps/desktop`。2 passed（3.5s） |

Playwright 两行是：

`e2e/parse-degrade-hint.spec.ts:13:1 › shows the unconfigured sentence only in contrast and translation`

`e2e/parse-degrade-hint.spec.ts:49:1 › hides the sentence when the seam is configured or a W7 error`

这不是 Windows 真机，也不是官方 CI 的 `desktop-e2e-windows` 结果。

写入本文件并把 changelog 的 PR 列改成 #248 之后，又跑了一次 `node tools/check-docs/check.mjs`，退出码 0，findings 0。上面的 vitest、eslint、typecheck、compare 和 playwright 没有再跑。
