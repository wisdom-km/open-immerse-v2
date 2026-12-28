export function consentDialogOpen(): boolean {
  return document.querySelector(".oi-egress-dialog") !== null;
}

export function watchConsentDialog(onSettled: () => void): () => void {
  let seen = consentDialogOpen();
  let frames = 0;
  let raf = 0;
  const observer = new MutationObserver(() => {
    const open = consentDialogOpen();
    if (open) {
      seen = true;
      return;
    }
    if (seen) {
      onSettled();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  const tick = (): void => {
    if (consentDialogOpen()) {
      seen = true;
      return;
    }
    if (seen) {
      onSettled();
      return;
    }
    frames += 1;
    if (frames < 8) {
      raf = window.requestAnimationFrame(tick);
      return;
    }
    onSettled();
  };
  raf = window.requestAnimationFrame(tick);
  return () => {
    observer.disconnect();
    window.cancelAnimationFrame(raf);
  };
}
