import { createRoot } from "react-dom/client";

import "../../../../packages/features/markdown/src/ui/markdown-reader.css";
import "./markdown-shell.css";
import { startExtractHost } from "./pdf-extract/start-extract-host.js";
import { Shell } from "./shell.js";

const root = document.querySelector("#root");
if (root === null) {
  throw new Error("renderer");
}
startExtractHost();
createRoot(root).render(<Shell />);
