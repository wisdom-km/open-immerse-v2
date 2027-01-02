/** ARCHITECTURE §9 草案。style-src 仍只允许同源样式表；阅读切片用行内 style 定位选区工具条，并用 style 元素注入侧栏布局，因此单独放行 style-src-attr 与 style-src-elem 的 unsafe-inline。 */
export const CONTENT_SECURITY_POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; style-src-elem 'self' 'unsafe-inline'; style-src-attr 'unsafe-inline'; img-src 'self' oi-asset:; font-src 'self'; connect-src 'self' oi-asset:; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
