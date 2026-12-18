# PR #277 命令记录

规格提交是 `e5bbbfa9568645cdeb9083489a682744d1fec426`（`docs(prd): 写入第一版纯多模态与并行规则放宽`）。父提交 / 基线 official main `13bfc269e506c363573b14c3dd170d6c435d4ace`。本文件是其后的证据提交。

钉住的 Node 是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。`corepack pnpm --version` 打印 `10.34.9`。没有跑全库 `pnpm test`。没有写密钥。

工作目录是仓库根。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。

## 基线与安装

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `git rev-parse origin/main` | 0 | `13bfc269e506c363573b14c3dd170d6c435d4ace`。与交接基线相同。开工前本地 `origin/main` 曾停在快照里的 `78efb742`；`git fetch origin main` 之后与基线一致 |
| `corepack pnpm install --frozen-lockfile` | 0 | Lockfile is up to date，Already up to date。警告 `Ignored build scripts: esbuild@0.28.2`。`pnpm-lock.yaml` 没有改动 |

## 文档门禁与规格比对

在提交 `e5bbbfa` 上：

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/check-docs/check.mjs` | 0 | `check-docs: strict`。links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0 |
| `node tools/check-docs/check.mjs --strict` | 0 | 同上，findings 0。当前 `tools/check-docs/check.mjs` 在 findings 为 0 时退出 0；传入 `--strict` 不改变这一结果 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 36 段（200510 bytes）、ARCHITECTURE.md 66 段（385156 bytes）、RULES.md 跨度（2795 bytes）对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe`。68 条路径前缀 |

第一次在 amendment `new` 末尾多留一个换行时，`compare-spec-bytes` 退出码 1，`PRD.md differs at byte 41433`。把两条新 amendment 的 `new` 改成与切片文件实际字节一致后重跑，退出码 0。

## 仓库 check

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 1（未提交时） | 前序 format、lint、typecheck、typecheck:core、size、deps、core-tests、license、one-slice、commits、hotspots、pr-size、codegen 已跑完。G7 `git diff --exit-code` 因工作区未提交改动失败。不是生成文件漂移 |
| `GATE_BASE=origin/main corepack pnpm run check` | 0（`e5bbbfa`） | 全部门禁跑完。`check-one-slice: 0 feature slice(s)`。`check-pr-size: 36 non-generated lines ("G12")`。`check-file-size` 打印 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，不因此失败。codegen 后工作区干净 |

## 改动范围

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `git diff --stat origin/main` | 0 | 仅 `RULES.md`、`docs/approvals.md`、`docs/prd/03-05.md`、`docs/prd/08.md`、`docs/spec-changelog.md`、`tools/compare-spec-bytes/manifest.json`。6 files changed, 35 insertions(+), 1 deletion(-) |
| `git diff origin/main -- docs/approvals.md` | 0 | 追加 2026-12-19 02:05 与 02:09 两行。计数行只把决定部分 `8+1+1 条决定` 改为 `8+1+1+1+1 条决定`。第 89、315、352 行未出现在 diff 中 |

写入本文件并把 changelog 与台账对应位置改成 PR #277 之后，再跑：

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 200510 bytes、ARCHITECTURE.md 385156 bytes、RULES.md 跨度 2795 bytes，均 match。68 条路径前缀 |
| `node tools/check-docs/check.mjs` | 0 | findings 0 |
| `node tools/check-docs/check.mjs --strict` | 0 | findings 0 |

证据提交 `5ba876335956df397abb5c9585c15d46eb996626` 上再跑同一组命令：`compare-spec-bytes` 退出码 0（PRD.md 200510 bytes、ARCHITECTURE.md 385156 bytes、RULES.md 跨度 2795 bytes）；`check-docs` 与 `--strict` 退出码 0、findings 0；`GATE_BASE=origin/main corepack pnpm run check` 退出码 0；`check-pr-size: 84 non-generated lines ("G12")`。`git diff --stat origin/main` 只出现允许清单内的 7 个文件。`docs/approvals.md` 的删除行只有计数行。

提交 `908b477bd9d467b5162ce4e3010edb75da848e1b` 上再跑：`git rev-parse origin/main` 仍是 `13bfc269e506c363573b14c3dd170d6c435d4ace`；`compare-spec-bytes` 退出码 0（PRD.md 200510 bytes、ARCHITECTURE.md 385156 bytes、RULES.md 跨度 2795 bytes，68 条路径前缀）；`check-docs --strict` 退出码 0、findings 0；`GATE_BASE=origin/main corepack pnpm run check` 退出码 0；`check-pr-size: 86 non-generated lines ("G12")`。`git diff --stat origin/main` 仍只出现允许清单内的 7 个文件，85 insertions(+), 1 deletion(-)。`docs/approvals.md` 的删除行只有计数行。

提交 `14ed98083e102b1f5109a26d543cbab64dac0f13` 上再跑：`git rev-parse origin/main` 仍是 `13bfc269e506c363573b14c3dd170d6c435d4ace`；`compare-spec-bytes` 退出码 0（PRD.md 200510 bytes、ARCHITECTURE.md 385156 bytes、RULES.md 跨度 2795 bytes，68 条路径前缀）；`check-docs` 与 `--strict` 退出码 0、findings 0；`GATE_BASE=origin/main corepack pnpm run check` 退出码 0；`check-pr-size: 88 non-generated lines ("G12")`。`git diff --stat origin/main` 仍只出现允许清单内的 7 个文件，87 insertions(+), 1 deletion(-)。`docs/approvals.md` 的删除行只有计数行。未跑全库 `pnpm test`。
