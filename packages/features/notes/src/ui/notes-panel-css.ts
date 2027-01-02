export const NOTES_PANEL_CSS = `
.oi-notes-panel {
  box-sizing: border-box;
  width: 340px;
  max-width: 100%;
  height: 100%;
  min-height: 0;
  overflow: auto;
  color: var(--oi-reader-ink, CanvasText);
  background: var(--oi-reader-surface, Canvas);
  font-family: system-ui, sans-serif;
}
.oi-notes-panel * {
  box-sizing: border-box;
}
.oi-notes-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px;
  margin: 0;
  list-style: none;
}
.oi-notes-item {
  min-width: 0;
  overflow-wrap: anywhere;
  border: 1px solid var(--oi-reader-line-strong, CanvasText);
  padding: 8px;
}
.oi-notes-status,
.oi-notes-reanchor,
.oi-notes-quote,
.oi-notes-empty {
  overflow-wrap: anywhere;
}
.oi-notes-reanchor {
  font-weight: 600;
  text-decoration: underline;
}
.oi-notes-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.oi-notes-actions button,
.oi-notes-jump {
  min-width: 24px;
  min-height: 24px;
}
.oi-notes-dialog {
  max-width: min(480px, 100%);
  color: CanvasText;
  background: Canvas;
}
.oi-notes-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.oi-notes-panel :focus-visible,
.oi-notes-dialog :focus-visible {
  outline: 2px solid var(--oi-reader-focus, Highlight);
  outline-offset: 2px;
}
@media (forced-colors: active) {
  .oi-notes-panel,
  .oi-notes-item,
  .oi-notes-dialog,
  .oi-notes-reanchor,
  .oi-notes-status,
  .oi-notes-quote,
  .oi-notes-empty {
    color: CanvasText;
    background: Canvas;
    border-color: CanvasText;
  }
  .oi-notes-panel :focus-visible,
  .oi-notes-dialog :focus-visible {
    outline-color: CanvasText;
  }
}
`;
