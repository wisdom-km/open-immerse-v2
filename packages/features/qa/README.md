# qa

`qa` 切片：论文问答、上下文选取、引用核对与流式回答。规则在 `src/domain/`。用例在 `src/application/`。SQLite 表前缀 `qa_`。LLM 调用经 `@oi/providers` 的 `ChatTransport`，服务商细节不进本切片。外发检查与预算闸门经端口注入，本切片不 import `settings` 或 `budget`。

公开 API：`src/index.ts` 导出纯函数、用例工厂与端口类型。`src/pure.ts` 只转出无 IO 的 domain 函数与类型。`src/adapters/index.ts` 导出 SQLite 存储、LLM 适配器、迁移与 `createQaMain`。`src/ui/index.ts` 导出问答面板。测试替身在 `src/testing/`。

付费问答在发请求前调用 `BudgetGate.reserve`，科目为「服务商 + qa」，并透传 `documentId`。未配置、未同意、外发拒绝或预算不足时请求数为 0。流式回答经 `markdown` 的 `renderMarkdown` 与公式切分规则得到已闭合块和未闭合尾部。

所有者：@wisdom-km。热点文件：无。
