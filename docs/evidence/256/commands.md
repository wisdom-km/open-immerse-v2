# PR #256 命令记录

计划提交是 `139f90c037b77b238067a45d76aaa21c83283943`（`docs(ui-kit): 写入 MarkdownView 执行计划并补记五条批准`）。父提交 `052e44244db1f746e5360973ad69db06ed7c497e`。本文件是其后的证据提交。下面第一节的命令跑在该提交的文件内容上，没有再跑。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。没有跑全库 `pnpm test`，没有跑 `pnpm run check`，没有产品构建或安装。没有写密钥。未改日志。

## 139f90c 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/check-docs/check.mjs` | 0 | strict。links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 36 段（197056 bytes）、ARCHITECTURE.md 66 段（378597 bytes）、RULES.md 跨度（2795 bytes）对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe`。68 条路径前缀 |
| `git diff --check` | 0 | 无空白错误 |

`PRD.md`、`ARCHITECTURE.md`、`DESIGN.md`、`docs/design/md-reader.md`、`tools/compare-spec-bytes/manifest.json` 与 `compare.mjs` 未改。没有创建 `packages/ui-kit`。

把 changelog 的 PR 列改成 #256、文件列补上本路径，并把计划的证据链接改成 `docs/evidence/256/commands.md` 之后，在本文件还不存在时又跑了一次：`node tools/check-docs/check.mjs` 退出码 0，findings 0；`node tools/compare-spec-bytes/compare.mjs` 退出码 0，字节数与上表相同；`git diff --check` 退出码 0。写入本文件后再跑了一次 `node tools/check-docs/check.mjs`，退出码 0，findings 0。补上这一句之后又跑了一次，退出码仍是 0，findings 仍是 0。

## 实现工作区（父提交 6ba60268140ae988f82cc9d4b73225a840d7578f）

Node 仍是 v22.23.4，PATH 把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在前面。命令跑在提交前的工作区，包含本文件这一节。没有产品 install 或构建。没有写密钥。未改日志。没有接到 `apps/desktop`，不把下面任何一条写成真机 PASS。官方桌面 e2e 只在 Windows 的 CI 上跑，本机没有跑。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec tsc -p tsconfig.ui.json --noEmit` | 0 | ui-kit 的 src、test、test-setup |
| `corepack pnpm exec tsc --noEmit --project tsconfig.json` | 0 | 根项目。`packages/ui-kit/**` 仍被排除 |
| `corepack pnpm exec tsc -p tsconfig.core.json --noEmit` | 0 | core 项目 |
| `corepack pnpm exec eslint . --max-warnings 0` | 0 | 上限从 80 调到 92 之后。调之前同一命令退出码 1，原因是默认项目匹配超过 80 |
| `node tools/check-format/check.mjs` | 0 | Prettier |
| `node tools/check-file-size/check.mjs` | 0 | 仍只提示既有 `view-menu-gate.ts` 604 行。本包组件最长是 `markdown-view.tsx` 216 行 |
| `node tools/check-core-tests/check.mjs` | 0 | core 测试仍在 node 项目 |
| `node tools/check-license/check-npm.mjs` | 0 | 含 katex 0.19.1 |
| `node tools/check-deps/check.mjs` | 0 | 474 modules，1441 dependencies，no violations |
| `node tools/check-hotspots/check.mjs` | 0 | 只打印，不失败 |
| `GATE_BASE=origin/main node tools/check-one-slice/check.mjs` | 0 | 0 feature slices。`origin/main` 是 `052e44244db1f746e5360973ad69db06ed7c497e` |
| `node tools/check-docs/check.mjs` | 0 | findings 0 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | ARCHITECTURE.md 66 段 378608 bytes（补了 `UK --> C` 的唯一替换）。PRD 197056、RULES 跨度 2795，仍对准 `f8d5d01` |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，planned 12，unmapped 0，index 0。`UK --> C` 不在 planned 列表里 |
| `corepack pnpm run codegen` 然后 `git diff --exit-code`（生成物路径） | 0 | 生成物没有 diff |
| `corepack pnpm exec vitest run packages/ui-kit/test` | 0 | 3 files，15 tests |
| `corepack pnpm exec vitest run tools/check-arch-graph tools/check-hotspots/hotspot.test.ts tools/check-one-slice/slice.test.ts tools/codegen/drift.test.ts tools/compare-spec-bytes/compare.test.ts tools/check-commits/message.test.ts` | 0 | 这些文件单独跑时通过。其中 arch-graph 的仓库图用例打印 undocumented 0 |

`corepack pnpm test`（默认并发）在这台机器上退出码 1。第一次 1063 passed / 5 failed / 3 skipped：arch-graph 两条是当时层间图还没画 `UK --> C` 的真实失败，已用图、manifest 和两条夹具断言修好；另外三条是 5000ms 超时（`check-hotspots` 两条、`check-one-slice` 一条）。修好图之后再跑，212 files 里 3 files 失败，1065 passed / 4 failed / 3 skipped，失败仍是 5000ms 超时：`tools/check-commits/message.test.ts`、`tools/check-hotspots/hotspot.test.ts` 两条、`tools/check-one-slice/slice.test.ts`。再用 `--maxWorkers=8` 跑，Vitest 仍报告 spawn 了 191 个 worker，退出码 1，换成另外两条 5000ms 超时：`tools/check-pr-size/limit.test.ts`、`tools/codegen/drift.test.ts`。这些超时文件单独再跑都是退出码 0（commits / hotspots / one-slice / codegen drift / pr-size）。ui-kit 的 15 条没有出现在任何一次失败名单里。没有改这些测试的超时，也没有改 Vitest 配置去掩盖。CI 是否在官方 runner 上整库通过，以推送后的检查为准。

`pnpm run check` 整链没有在提交前一次跑完。提交 `8f6400a040d5a936bbd529f2c5c26f8f923a7925` 落盘后，`GATE_BASE=origin/main corepack pnpm run check` 退出码 0。G1、G2、typecheck、G14、G4、deps、core-tests、license、G18、commits、G11、G12、codegen 与 `git diff --exit-code` 都过了。G12 打印 1152 条非生成行，former hint 600，不因此失败。理由写在 PR 正文的 `G12:` 行：这一笔是计划里的整个 ui-kit，组件按文件拆开，`markdown-view.tsx` 216 行。G4 仍只提示既有 `apps/desktop/src/main/view-menu-gate.ts` 604 行，本 diff 没有改它。没有申请新的产品 install-or-build。

## 2026-12-08 13:03 批准行

只补台账。父提交仍是 `702695d936f2979d5946a8eb21bb8f9e90bfc88e`。没有改产品代码。未改日志。没有产品构建。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/check-docs/check.mjs` | 0 | findings 0。写入本段之前跑过一次；写入本段后再跑一次，退出码仍是 0 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD 197056 bytes、ARCHITECTURE 378608 bytes、RULES 跨度 2795 bytes，对准 `f8d5d01` |
| `git diff --check` | 0 | 无空白错误 |

## 2026-12-08 21:16 批准行

只补台账。父提交是 `1e5a1249a574a5c3964e512d47ea6ac85057055a`，tree `99b5ab8a0ca2d42571d11652cdd61bb340b1d1c7`。审查对象仍是这一对 SHA。没有改产品代码。未改日志。没有产品构建。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/check-docs/check.mjs` | 0 | findings 0。写入本段之前跑过一次；写入本段后再跑一次，退出码仍是 0 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD 197056 bytes、ARCHITECTURE 378608 bytes、RULES 跨度 2795 bytes，对准 `f8d5d01` |
| `git diff --check` | 0 | 无空白错误 |
