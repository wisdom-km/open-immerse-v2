export function currentFocus(): HTMLElement | null {
  return document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null;
}

export function restoreFocus(
  previous: HTMLElement | null,
  fallbacks: readonly (() => HTMLElement | null)[],
): void {
  if (usable(previous)) {
    previous.focus();
    return;
  }
  for (const find of fallbacks) {
    const node = find();
    if (usable(node)) {
      node.focus();
      return;
    }
  }
}

export function focusTermsTrigger(): HTMLElement | null {
  return buttonNamed("抽取术语…") ?? buttonNamed("术语") ?? buttonNamed("重试");
}

export function focusSettingsTrigger(): HTMLElement | null {
  return (
    buttonNamed("去设置") ??
    buttonNamed("设置") ??
    buttonNamed("术语") ??
    libraryRoot()
  );
}

export function focusPrivacyNav(): HTMLElement | null {
  const nav = document.querySelector('nav[aria-label="设置"]');
  if (!(nav instanceof HTMLElement)) {
    return buttonNamed("返回");
  }
  const current = nav.querySelector('button[aria-current="page"]');
  if (current instanceof HTMLElement) {
    return current;
  }
  return buttonNamed("隐私与数据") ?? buttonNamed("返回");
}

function buttonNamed(name: string): HTMLElement | null {
  const buttons = document.querySelectorAll("button");
  for (const node of buttons) {
    if (node instanceof HTMLButtonElement && node.textContent === name) {
      return node;
    }
  }
  return null;
}

function libraryRoot(): HTMLElement | null {
  const library = document.querySelector(".library, [data-library]");
  return library instanceof HTMLElement ? library : null;
}

function usable(node: HTMLElement | null): node is HTMLElement {
  return (
    node !== null &&
    node !== document.body &&
    node.isConnected &&
    node instanceof HTMLButtonElement &&
    !node.hasAttribute("disabled")
  );
}
