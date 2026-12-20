# parsing

Issue #119 的 `parsing` 切片。文字层规则集 `oi-rules/1`：R1 扫描页判定，R2 段落切分与跨行连字符恢复。规则在 `src/domain/text-layer/`，无 IO、无 PDF 库。R3 公式边界启发式在 `src/domain/formula-spans/`，只做 TS 侧测试，不纳入 §7.10 双端对拍。

第一版 `multimodal-only` 整页识别：`recognizeWholePage` 接收 renderer 传入的页面图与文字层，经 `MultimodalProvider` 识别后规范化为 `WholePageRecognition`。本切片不调用 PDF.js。`bbox-align` 仍在 `document`。

公开 API：`src/index.ts` 导出文字层规则、整页识别用例与端口类型。`src/pure.ts` 只导出纯函数与类型，不含用例。`@oi/providers` 只出现在 `src/adapters/`。

所有者：@wisdom-km。
