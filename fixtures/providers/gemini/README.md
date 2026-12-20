# gemini 样例

合成数据。假 Key 前缀 `oitest_`。没有真实论文页面。

来源：

- Gemini generateContent：https://aistudio.google.com/api-reference/generate-content/generate-content （查阅日期 2026-12-20）
- 流式：`:streamGenerateContent?alt=sse`
- 用量：`usageMetadata.promptTokenCount` / `candidatesTokenCount` / `totalTokenCount`
- Key 只放 `x-goog-api-key` 请求头，URL 不含 `key=`

脱敏规则：样例不含真实 Key。默认端点格式是 `gemini-generate-content`。
