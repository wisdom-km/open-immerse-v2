export function modalDialogOpen(): boolean {
  return (
    document.querySelector(
      'dialog[open], [role="dialog"][aria-modal="true"]',
    ) !== null
  );
}
