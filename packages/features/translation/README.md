# translation

Issue #288 阶段 1 的 `translation` 切片纯域逻辑。规则在 `src/domain/`，无 IO、无 SQLite、无 IPC。

公开 API：`src/index.ts` 与 `src/pure.ts` 导出提示词构建、缓存键、公式决定摘要、术语命中、块分批、失败分类、块级重试、进度聚合、翻译块范围与单块重译判定。

所有者：@wisdom-km。
