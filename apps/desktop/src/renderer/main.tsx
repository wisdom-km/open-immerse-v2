import { createRoot } from "react-dom/client";

import "../../../../packages/features/markdown/src/ui/markdown-reader.css";
import { Shell } from "./shell.js";

const root = document.querySelector("#root");
if (root === null) {
  throw new Error("renderer");
}
createRoot(root).render(<Shell />);
