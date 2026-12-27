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
const extractHost = startExtractHost();
window.addEventListener("beforeunload", () => {
  disposeExtractHost(extractHost);
});
createRoot(root).render(<Shell />);
