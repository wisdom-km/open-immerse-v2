# markdown

单文件 `.md` 的 core：打开、读取、最近、关闭、只读能力。解析在 `domain/parse/`。没有 adapters，没有界面。

公开 API：`index.ts` 转出解析 seam，以及 `createOpenFile`、`createReadFile`、`createListRecent`、`createClose`、`createGetCapabilities`、`createOpenSessions`。

所有者：@wisdom-km。热点文件：无。
