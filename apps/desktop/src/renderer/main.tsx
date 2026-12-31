import { createRoot } from "react-dom/client";

import "../../../../packages/features/markdown/src/ui/markdown-reader.css";
import "./markdown-shell.css";
import {
  disposeExtractHost,
  startExtractHost,
} from "./pdf-extract/start-extract-host.js";
import { Shell } from "./shell.js";

const root = document.querySelector("#root");
if (root === null) {
  throw new Error("renderer");
}
const extractHost: { current: Awaited<ReturnType<typeof startExtractHost>> } = {
  current: undefined,
};
void startExtractHost().then((bridge) => {
  extractHost.current = bridge;
});
window.addEventListener("beforeunload", () => {
  disposeExtractHost(extractHost.current);
});
createRoot(root).render(<Shell />);
