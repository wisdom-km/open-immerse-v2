# translation

`translation` 切片：占位保护、完整性校验、Markdown 还原、按块翻译、缓存与重译。规则在 `src/domain/`。用例在 `src/application/`。SQLite 表前缀 `tr_`，适配器读写 `tr_blocks` 与 `tr_cache`。LLM 调用经 `@oi/providers` 的 `ChatTransport`，服务商细节不进本切片。

公开 API：`src/index.ts` 导出纯函数、用例工厂与端口类型（含 `createGetBlocks` 与 `MarkdownRenderer`）。`src/pure.ts` 只转出无 IO 的 domain 函数与类型。`src/adapters/index.ts` 导出 `createSqliteTranslationStore`、`createLlmTranslationProvider`、`applyTranslationMigrations`，避免 G14 把 Node / providers 拉进 core。测试替身在 `src/testing/`。

付费翻译在发请求前调用 `BudgetGate.reserve`，并透传 `documentId`。缓存命中与纯公式块不预留。取消时释放预占，不把用户取消写成永久失败。

所有者：@wisdom-km。热点文件：无。
