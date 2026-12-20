# providers

服务商适配层。入口是 `src/index.ts`，只导出 `createChatTransport`、`createOcrTransport`、`listPresets`。依赖 `@oi/contracts`、`@oi/kernel`、`@oi/platform-node`。不依赖切片。

本批实现对话类三格式：`openai-chat`、`anthropic-messages`、`gemini-generate-content`。OCR 传输层保留入口，请求为 0。

所有者：@wisdom-km。热点文件：无。
