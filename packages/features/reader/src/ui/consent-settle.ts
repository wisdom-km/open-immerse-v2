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

export function watchConsentDialog(onSettled: () => void): () => void {
  let seen = consentDialogOpen();
  let raf = 0;
  let stopped = false;
  const observer = new MutationObserver(() => {
    settleIfClosed();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  const tick = (): void => {
    if (stopped) {
      return;
    }
    if (settleIfClosed()) {
      return;
    }
    raf = window.requestAnimationFrame(tick);
  };
  raf = window.requestAnimationFrame(tick);
  return () => {
    stopped = true;
    observer.disconnect();
    window.cancelAnimationFrame(raf);
  };

  function settleIfClosed(): boolean {
    const open = consentDialogOpen();
    if (open) {
      seen = true;
      return false;
    }
    if (!seen) {
      return false;
    }
    stopped = true;
    observer.disconnect();
    window.cancelAnimationFrame(raf);
    onSettled();
    return true;
  }
}
