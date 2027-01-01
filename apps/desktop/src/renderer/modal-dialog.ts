export function modalDialogOpen(): boolean {
  return (
    document.querySelector(
      'dialog[open], [role="dialog"][aria-modal="true"]',
    ) !== null
  );
}

export function dialogOpen(): boolean {
  return document.querySelector('dialog[open], [role="dialog"]') !== null;
}
