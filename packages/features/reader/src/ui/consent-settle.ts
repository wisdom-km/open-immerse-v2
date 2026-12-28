export function consentDialogOpen(): boolean {
  return document.querySelector(".oi-egress-dialog") !== null;
}

export function overlayBlocksEscape(): boolean {
  return (
    consentDialogOpen() ||
    document.querySelector(".oi-settings") !== null ||
    document.querySelector(".oi-settings-dialog") !== null
  );
}
