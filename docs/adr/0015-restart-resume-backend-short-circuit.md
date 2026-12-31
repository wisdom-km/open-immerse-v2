# 0015 重启续跑把整篇完成判定收回后端

状态：采纳。日期：2026-12-31（Asia/Shanghai）。决定人：Wisdom。

本页只记录这一次已批准的跨切片交付。不改 RULES 的「一个 PR 一个切片」作为以后的默认，不合入 PR #238，不发版。批准：Wisdom 2026-12-31 10:34（Asia/Shanghai），卡片 `t4262s23497`，以 1 个收敛 PR 交付 Issue #333。来源：[Issue #333](https://github.com/wisdom-km/open-immerse-v2/issues/333)，Refs [#288](https://github.com/wisdom-km/open-immerse-v2/issues/288)、[#323](https://github.com/wisdom-km/open-immerse-v2/issues/323)。

## 背景

阅读器曾用 `needsStart` 凭已读译文块猜测整篇是否还要启动。重启后部分页已译完、且没有 pending 块时，前端不再调用 `startDocument`，剩余页不会续跑。P7 要求界面只展示，整篇是否已译完、是否需要启动由后端判定。

同一条路径上，SQLite 会留下 `extracted=1` 且尚未识别的中断页，页图只在内存里。重启或取消后内存页图为空，流水线若把缺图当成失败就会静默跳过该页。G18 只数 `packages/features/<切片>/src/`。去掉 `needsStart` 在 `reader`，缺图回退在 `ingest`。只改一侧会留下半截路径：前端仍拦截启动，或后端续跑仍漏中断页。

## 选项

1. 先合 `reader`，去掉前端拦截；再合 `ingest` 的缺图回退。中间态是界面会启动，但中断页仍可能被跳过，或反过来。
2. 把完成判定留在 `reader`，只修 desktop 进度和 SQLite。这继续违反 P7，重启后续跑仍取决于前端猜测。
3. 按已批准的一条用户路径，在同一个 PR 里把整篇完成判定收回后端，并在 `ingest` core 与 SQLite adapter 双保险恢复缺页图的中断页。用本页说明这次为什么跨两个切片。

## 决定

取第 3 条。范围只包括 Issue #333 的三项：重启后续跑、中断页缺图不静默跳过、续跑进度连续且 `TaskChip` 能收起。

- 「整篇是否已译完 / 需启动」从 `reader` 的 `needsStart` 收回到后端。desktop 在 preflight 前用 `counts.recorded` 判断；总页数未知时不短路，且不调用 `resolve()`。
- `ingest` 在缺内存页图时清除 extracted 并回退重提，单页最多 1 次。SQLite 在进程启动和丢弃页图时复位未完成页的 extracted。
- 不改 `packages/contracts`，不加新控件，不改 DESIGN。
- 以后的 PR 仍然一个切片。本页不授权再把无关切片并进来。

## 后果

- 这一次 G18 因本页放行 `reader` 与 `ingest`。desktop、contracts 与文档不计入切片数。
- 没有本页的后续 PR 仍然一个切片。
- 已配置时，切到对照或译文会先展示已有译文，再幂等启动。全页完成后再次启动返回 noop，不查预算、不弹外发同意、不发 API。
