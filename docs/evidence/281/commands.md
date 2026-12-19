# PR #281 命令记录

规格提交是 `0bf536528ac8d897d3a84dbcc740a02d86374296`（`docs(prd): 落盘第一版范围三项拍板`）。父提交 / 基线 official main `3ee7e923d5524e545b95cbd936faae3f73bc4a91`。本文件是其后的证据提交。

钉住的 Node 是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。`corepack pnpm --version` 打印 `10.34.9`。没有跑全库 `pnpm test`。没有写密钥。

工作目录是仓库根。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。

gitleaks 8.30.1，装法与 CI 相同：`gitleaks_8.30.1_linux_x64.tar.gz`，sha256 `551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`，二进制 `/tmp/gitleaks`。

## 基线与安装

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `git fetch origin && git rev-parse origin/main` | 0 | `3ee7e923d5524e545b95cbd936faae3f73bc4a91`。与交接基线相同。开工前本地 `main` 曾停在快照里的 `1c3bb5f`；fetch 并 fast-forward 之后与基线一致 |
| `corepack pnpm install --frozen-lockfile` | 0 | Lockfile is up to date，Already up to date。警告 `Ignored build scripts: esbuild@0.28.2`。`pnpm-lock.yaml` 没有改动 |

## 文档门禁与规格比对

在提交 `0bf5365` 上：

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/check-docs/check.mjs` | 0 | `check-docs: strict`。links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0 |
| `node tools/check-docs/check.mjs --strict` | 0 | 同上，findings 0 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 36 段（200724 bytes）、ARCHITECTURE.md 66 段（385156 bytes）、RULES.md 跨度（2795 bytes）对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe`。68 条路径前缀。RULES.md 第 121 行不在 compare 的 RULES 跨度内，无需 amendment |

## 仓库 check 与密钥扫描

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 0 feature slice(s)`。`check-pr-size: 34 non-generated lines ("G12")`。`check-file-size` 打印 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，不因此失败。codegen 后工作区干净 |
| `node tools/gate-remediation/run.mjs --id G9 -- /tmp/gitleaks detect --source . --config .gitleaks.toml --redact --no-banner` | 0 | `1256 commits scanned`。`no leaks found` |

## 改动范围

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `git diff --stat origin/main` | 0 | 仅 `RULES.md`、`docs/approvals.md`、`docs/prd/03-05.md`、`docs/prd/08.md`、`docs/spec-changelog.md`、`tools/compare-spec-bytes/manifest.json`。6 files changed, 28 insertions(+), 6 deletions(-) |
| `git diff origin/main -- docs/approvals.md` | 0 | 追加 2026-12-19 02:48 一行。计数行只把决定部分 `8+1+1+1+1 条决定` 改为 `8+1+1+1+1+1 条决定`。第 400、401 行未改 |
| `git diff origin/main -- RULES.md` | 0 | 只有第 121 行「§4 第 3 条」改为「§4.1 第 3 条」 |
| `git grep -n '待 Wisdom 确认' -- docs/prd/08.md docs/prd/03-05.md` | 1 | 无命中。§8.2 与 `docs/prd/03-05.md` 第 26 行不再含本单三项待确认 |

写入本文件并把 changelog 改成 PR #281 之后，在证据提交 `30679170ecff5529b4ed12cd05970a099543e5e2` 上再跑：

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 200724 bytes、ARCHITECTURE.md 385156 bytes、RULES.md 跨度 2795 bytes，均 match。68 条路径前缀 |
| `node tools/check-docs/check.mjs` | 0 | findings 0 |
| `node tools/check-docs/check.mjs --strict` | 0 | findings 0 |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | `check-pr-size: 78 non-generated lines ("G12")` |
| `node tools/gate-remediation/run.mjs --id G9 -- /tmp/gitleaks detect --source . --config .gitleaks.toml --redact --no-banner` | 0 | `1257 commits scanned`。`no leaks found` |
| `git diff --stat origin/main` | 0 | 允许清单内 7 个文件，72 insertions(+), 6 deletions(-) |

未跑全库 `pnpm test`。本单无代码改动。
