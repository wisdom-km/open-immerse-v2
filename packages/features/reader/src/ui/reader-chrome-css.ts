export const READER_CHROME_CSS = `
.oi-reader-side {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.oi-reader-side-tabs {
  display: flex;
  flex: 0 0 auto;
  gap: 0.25rem;
  padding: 0.5rem 0.75rem 0;
}
.oi-reader-side-tabs [role="tab"] {
  flex: 1 1 0;
  min-width: 0;
  white-space: nowrap;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.oi-reader-side-tabs [role="tab"][aria-selected="true"] {
  border-bottom-color: var(--oi-reader-ink, CanvasText);
  font-weight: 600;
}
.oi-reader-side-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}
.oi-reader-selection-toolbar {
  position: fixed;
  z-index: 4;
  display: flex;
  gap: 0.25rem;
  padding: 0.25rem;
  border: 1px solid var(--oi-reader-line, CanvasText);
  background: var(--oi-seltb-bg, #2B2A28);
  color: var(--oi-seltb-fg, #FFFFFF);
}
.oi-reader-selection-toolbar button {
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.oi-reader-block-actions {
  visibility: hidden;
}
.oi-reader-block:hover .oi-reader-block-actions,
.oi-reader-block:focus-within .oi-reader-block-actions {
  visibility: visible;
}
.oi-reader-anchor-hit {
  outline: 2px solid var(--oi-reader-focus, CanvasText);
  background: var(--oi-reader-highlight, rgb(47 85 212 / 0.10));
}
@media (forced-colors: active) {
  .oi-reader-side-tabs [role="tab"],
  .oi-reader-selection-toolbar,
  .oi-reader-selection-toolbar button,
  .oi-reader-block-actions button,
  .oi-reader-anchor-hit {
    color: CanvasText;
    background: Canvas;
    border-color: CanvasText;
    forced-color-adjust: none;
  }
  .oi-reader-side-tabs [role="tab"][aria-selected="true"] {
    border-bottom: 2px solid CanvasText;
    outline: 1px solid CanvasText;
  }
  .oi-reader-anchor-hit {
    outline: 2px solid CanvasText;
  }
}
`;
