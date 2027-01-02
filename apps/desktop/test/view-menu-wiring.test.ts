import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { beforeEach, expect, it, vi } from "vitest";

import {
  openFileEvent,
  viewBilingualEvent,
  viewOriginalEvent,
  viewTranslationEvent,
} from "../src/main/library-menu.js";
import { startLibrary } from "../src/main/library-wiring.js";
import { createViewMenuEpoch } from "../src/main/view-menu-epoch.js";

type FakeItem = {
  id?: string;
  label?: string;
  type?: string;
  checked?: boolean;
  enabled?: boolean;
  accelerator?: string;
  click?: () => void | Promise<void>;
  submenu?: { items: FakeItem[] } | null;
  role?: string;
};

type FakeMenu = { items: FakeItem[] };

type Mode =
  | "live"
  | "no-getter"
  | "throw-getter"
  | "other-object"
  | "empty"
  | "drop-slot"
  | "checkbox"
  | "checked"
  | "throw-set";

const control = vi.hoisted(() => ({
  wait: Promise.resolve(),
  task: Promise.resolve(),
  clickTask: Promise.resolve(0),
  clicks: 0,
  noteNone: 0,
  marks: [] as string[],
  destroyed: 0,
  postChecks: 0,
  rejectWith: null as Error | null,
}));

const shell = vi.hoisted(
  (): {
    mode: Mode;
    template: FakeMenu;
    built: FakeMenu;
    current: FakeMenu;
    scripts: string[];
    quits: Array<() => void>;
    windows: boolean;
    rejectScript: boolean;
    sets: number;
  } => ({
    mode: "live",
    template: { items: [] },
    built: { items: [] },
    current: { items: [] },
    scripts: [],
    quits: [],
    windows: true,
    rejectScript: false,
    sets: 0,
  }),
);

vi.mock("../src/main/view-menu-gate.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../src/main/view-menu-gate.js")>();
  return {
    ...actual,
    createViewMenuGate(ports: Parameters<typeof actual.createViewMenuGate>[0]) {
      const gate = actual.createViewMenuGate({
        ...ports,
        postCheck: () =>
          control.wait.then(() => {
            control.postChecks += 1;
            return ports.postCheck();
          }),
      });
      return {
        get committed() {
          return gate.committed;
        },
        get install() {
          return gate.install;
        },
        get pendingMark() {
          return gate.pendingMark;
        },
        submit(shape: Parameters<typeof gate.submit>[0], mark: string) {
          if (control.rejectWith !== null) {
            const task = Promise.reject(control.rejectWith);
            control.task = task;
            return task;
          }
          const task = gate.submit(shape, mark);
          control.task = task;
          return task;
        },
        noteNone(mark: string) {
          control.noteNone += 1;
          control.marks.push(mark);
          return gate.noteNone(mark);
        },
        click(event: string) {
          const task = gate.click(event);
          control.clickTask = task;
          control.clicks += 1;
          return task;
        },
        setDestroyed(destroyed: boolean) {
          control.destroyed += 1;
          gate.setDestroyed(destroyed);
        },
        submitCandidate: gate.submitCandidate.bind(gate),
      };
    },
  };
});

vi.mock("electron", () => ({
  app: {
    on(event: string, listener: () => void) {
      if (event === "will-quit") shell.quits.push(listener);
    },
  },
  BrowserWindow: {
    getAllWindows: () => (shell.windows ? [windowStub()] : []),
  },
  dialog: {},
  Menu: {
    buildFromTemplate(template: readonly TemplateEntry[]) {
      shell.template = fullMenu(template);
      shell.built = shell.mode === "empty" ? { items: [] } : shell.template;
      return shell.built;
    },
    setApplicationMenu(menu: FakeMenu) {
      shell.sets += 1;
      if (shell.mode === "throw-set") throw new Error("set failed");
      shell.current = menu;
    },
    get getApplicationMenu() {
      if (shell.mode === "no-getter") return undefined;
      return () => {
        if (shell.mode === "throw-getter") throw new Error("getter failed");
        if (shell.mode === "other-object") return impostor();
        return shell.current;
      };
    },
  },
  protocol: { handle() {} },
}));

beforeEach(() => {
  control.wait = Promise.resolve();
  control.task = Promise.resolve();
  control.clickTask = Promise.resolve(0);
  control.clicks = 0;
  control.noteNone = 0;
  control.marks = [];
  control.destroyed = 0;
  control.postChecks = 0;
  control.rejectWith = null;
  shell.mode = "live";
  shell.template = { items: [] };
  shell.built = { items: [] };
  shell.current = { items: [] };
  shell.scripts = [];
  shell.quits = [];
  shell.windows = true;
  shell.rejectScript = false;
  shell.sets = 0;
});

it("returns the command map before postCheck and installs plain none", async () => {
  const started = boot();
  try {
    expect(started.handlers.has("library.list")).toBe(true);
    expect(shell.sets).toBe(1);
    expect(control.postChecks).toBe(0);
    expect(shell.current).toBe(shell.built);
    expect(plainSlots(shell.current).map((item) => item.label)).toEqual([
      "原文",
      "对照",
      "译文",
    ]);
    await control.task;
    expect(control.postChecks).toBe(1);
    expect(control.noteNone).toBe(0);
    expect(control.destroyed).toBe(0);
  } finally {
    started.close();
  }
});

it("commits startup none when a leaf submenu is null and a later view click dispatches", async () => {
  const started = boot();
  try {
    await control.task;
    expect(
      plainSlots(shell.current).every((item) => item.submenu === null),
    ).toBe(true);
    expect(await pressView("原文")).toBe(1);
    expect(shell.scripts).toEqual([scriptFor(viewOriginalEvent)]);
  } finally {
    started.close();
  }
});

it("disables 术语 until a PDF view shape is committed", async () => {
  const epoch = createViewMenuEpoch();
  const page = manualWindow(4);
  epoch.attach(page.win as never);
  page.emit("did-navigate", {}, "oi-app://app/index.html");
  const started = boot(epoch);
  try {
    await control.task;
    const idle = walk(shell.template).find((item) => item.label === "术语");
    expect(idle?.enabled).toBe(false);
    expect(idle?.accelerator).toBeUndefined();
    void idle?.click?.();
    expect(shell.scripts).toEqual([]);
    await report(started.handlers, "original", 1);
    await control.task;
    const live = walk(shell.template).find((item) => item.label === "术语");
    expect(live?.enabled).toBe(true);
    void live?.click?.();
    expect(shell.scripts.at(-1)).toBe(
      'window.dispatchEvent(new Event("oi-view-terms"))',
    );
    await report(started.handlers, "none", 2);
    await control.task;
    const left = walk(shell.template).find((item) => item.label === "术语");
    expect(left?.enabled).toBe(false);
    void left?.click?.();
    expect(shell.scripts.at(-1)).toBe(
      'window.dispatchEvent(new Event("oi-view-terms"))',
    );
  } finally {
    started.close();
  }
});

it("sends the three view clicks through the gate and leaves other items on dispatch", async () => {
  const started = boot();
  try {
    await control.task;
    expect(await pressView("原文")).toBe(1);
    expect(await pressView("对照")).toBe(1);
    expect(await pressView("译文")).toBe(1);
    expect(shell.scripts).toEqual([
      scriptFor(viewOriginalEvent),
      scriptFor(viewBilingualEvent),
      scriptFor(viewTranslationEvent),
    ]);
    expect(
      plainSlots(shell.current).every(
        (item) => item.type === "normal" && item.checked === false,
      ),
    ).toBe(true);
    const sets = shell.sets;
    pressCommand("打开…");
    pressCommand("后退");
    expect(shell.sets).toBe(sets);
    expect(shell.scripts.at(-2)).toBe(scriptFor(openFileEvent));
    expect(shell.scripts.at(-1)).toContain("oi-history-back");
  } finally {
    started.close();
  }
});

it("does not dispatch an early click and does not replay it", async () => {
  const hold = deferred();
  control.wait = hold.promise;
  const started = boot();
  try {
    expect(shell.sets).toBe(1);
    expect(await pressView("对照")).toBe(0);
    expect(shell.scripts).toEqual([]);
    hold.resolve();
    await control.task;
    expect(shell.scripts).toEqual([]);
    expect(await pressView("对照")).toBe(1);
    expect(shell.scripts).toEqual([scriptFor(viewBilingualEvent)]);
  } finally {
    started.close();
  }
});

it("does not treat a failed startup menu as known", async () => {
  for (const mode of [
    "empty",
    "drop-slot",
    "checkbox",
    "checked",
    "throw-getter",
    "no-getter",
    "other-object",
    "throw-set",
  ] as const) {
    shell.mode = mode;
    shell.sets = 0;
    shell.scripts = [];
    const started = boot();
    try {
      await expectHandled();
      await control.task;
      expect(await pressView("原文")).toBe(0);
      expect(shell.scripts).toEqual([]);
    } finally {
      started.close();
    }
  }
}, 15_000);

it("catches a rejected install task from startLibrary", async () => {
  control.rejectWith = new Error("install task rejected");
  const started = boot();
  try {
    expect(started.handlers.has("library.list")).toBe(true);
    expect(shell.sets).toBe(0);
    await expectHandled();
  } finally {
    started.close();
  }
});

it("keeps a view click quiet when executeJavaScript rejects and when no window exists", async () => {
  const started = boot();
  try {
    await control.task;
    shell.rejectScript = true;
    expect(await pressView("译文")).toBe(0);
    expect(shell.scripts).toEqual([scriptFor(viewTranslationEvent)]);
    shell.windows = false;
    shell.scripts = [];
    const sets = shell.sets;
    expect(await pressView("原文")).toBe(1);
    expect(shell.sets).toBe(sets + 1);
    expect(shell.scripts).toEqual([]);
  } finally {
    started.close();
  }
});

it("does not push the gate when the library quit listener runs", async () => {
  const started = boot();
  try {
    await control.task;
    const quits = shell.quits.splice(0);
    for (const quit of quits) quit();
    expect(control.destroyed).toBe(0);
    expect(await pressView("对照")).toBe(1);
    expect(shell.scripts).toEqual([scriptFor(viewBilingualEvent)]);
  } finally {
    started.close();
  }
});

it("N10 keeps noteNone at 0 before the first open commit", async () => {
  const epoch = createViewMenuEpoch();
  const page = manualWindow(4);
  const started = boot(epoch);
  try {
    expect(control.noteNone).toBe(0);
    epoch.attach(page.win as never);
    expect(control.noteNone).toBe(0);
    expect(control.marks).toEqual([]);
    page.emit("did-navigate", {}, "about:blank");
    page.emit("did-fail-provisional-load", {}, -3, "err", "about:blank", true);
    expect(epoch.read(4)).toEqual({ phase: "retired", epoch: 0, floor: 0 });
    await control.task;
    expect(control.noteNone).toBe(0);
    expect(control.destroyed).toBe(0);
    page.emit("closed");
    expect(control.destroyed).toBeGreaterThan(0);
    expect(control.noteNone).toBe(0);
    expect(epoch.read(4)).toBeUndefined();
  } finally {
    started.close();
  }
});

it("N3 notes open, retire, and renderer gone after a real commit", async () => {
  const epoch = createViewMenuEpoch();
  const page = manualWindow(4);
  const started = boot(epoch);
  try {
    await control.task;
    epoch.attach(page.win as never);
    page.emit("did-navigate", {}, "oi-app://app/index.html");
    page.emit("did-navigate", {}, "about:blank");
    page.emit("did-navigate", {}, "oi-app://app/index.html");
    page.emit("render-process-gone", {}, { reason: "crashed" });
    expect(control.marks).toEqual([
      "4:open:1",
      "4:retired:1",
      "4:open:2",
      "4:retired:2",
    ]);
  } finally {
    started.close();
  }
});

it("accepts an unmarked view menu and rejects a checked item on another mode", async () => {
  const epoch = createViewMenuEpoch();
  const page = manualWindow(4);
  epoch.attach(page.win as never);
  page.emit("did-navigate", {}, "oi-app://app/index.html");
  const started = boot(epoch);
  try {
    await control.task;
    const accepted = await report(started.handlers, "original", 1);
    expect(accepted).toEqual({ ok: true, value: { epoch: 1 } });
    expect(epoch.read(4)?.floor).toBe(1);
    expect(checkedId(shell.current)).toBeUndefined();
    const hold = deferred();
    control.wait = hold.promise;
    const pending = report(started.handlers, "contrast", 2);
    for (const item of plainSlots(shell.current)) {
      item.checked = item.id === viewOriginalEvent;
    }
    hold.resolve();
    await expect(pending).resolves.toEqual({
      ok: false,
      error: { code: "rejected", retryable: false },
    });
    expect(epoch.read(4)?.floor).toBe(1);
    expect(shell.current).toBe(shell.built);
  } finally {
    started.close();
  }
});

it("rejects a marked menu when the submit asked for an active mode", async () => {
  const epoch = createViewMenuEpoch();
  const page = manualWindow(4);
  epoch.attach(page.win as never);
  page.emit("did-navigate", {}, "oi-app://app/index.html");
  const started = boot(epoch);
  try {
    await control.task;
    const hold = deferred();
    control.wait = hold.promise;
    const pending = report(started.handlers, "translation", 1);
    for (const item of plainSlots(shell.current)) {
      item.type = "radio";
      item.checked = item.id === viewTranslationEvent;
    }
    hold.resolve();
    await expect(pending).resolves.toEqual({
      ok: false,
      error: { code: "rejected", retryable: false },
    });
    expect(epoch.read(4)?.floor).toBe(0);
  } finally {
    started.close();
  }
});

it("keeps plain items after original, contrast, and translation are accepted", async () => {
  const epoch = createViewMenuEpoch();
  const page = manualWindow(4);
  epoch.attach(page.win as never);
  page.emit("did-navigate", {}, "oi-app://app/index.html");
  const started = boot(epoch);
  try {
    await control.task;
    const modes = ["original", "contrast", "translation"] as const;
    for (const [index, mode] of modes.entries()) {
      const accepted = await report(started.handlers, mode, index + 1);
      expect(accepted).toEqual({ ok: true, value: { epoch: 1 } });
      expect(epoch.read(4)?.floor).toBe(index + 1);
      const slots = plainSlots(shell.current);
      expect(slots).toHaveLength(3);
      for (const item of slots) {
        expect(item.type).toBe("normal");
        expect(item.checked).toBe(false);
      }
    }
  } finally {
    started.close();
  }
});

it("N5 destroys after a leading listener closes during attached", async () => {
  const hold = deferred();
  control.wait = hold.promise;
  const epoch = createViewMenuEpoch();
  const page = manualWindow(4);
  epoch.subscribe((notice) => {
    if (notice.kind === "attached") page.emit("closed");
  });
  const started = boot(epoch);
  try {
    const sets = shell.sets;
    epoch.attach(page.win as never);
    expect(control.destroyed).toBeGreaterThan(0);
    expect(control.noteNone).toBe(0);
    hold.resolve();
    await control.task;
    expect(shell.sets).toBe(sets);
    expect(await pressView("原文")).toBe(0);
    expect(shell.scripts).toEqual([]);
    expect(
      plainSlots(shell.current).every((item) => item.type === "normal"),
    ).toBe(true);
  } finally {
    started.close();
  }
});

function boot(epoch?: ReturnType<typeof createViewMenuEpoch>): {
  handlers: ReturnType<typeof startLibrary>;
  close: () => void;
} {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-view-menu-"));
  const handlers =
    epoch === undefined
      ? startLibrary(path.join(root, "data"))
      : startLibrary(path.join(root, "data"), undefined, epoch);
  return {
    handlers,
    close() {
      for (const quit of shell.quits.splice(0)) quit();
      rmSync(root, { recursive: true, force: true });
    },
  };
}

function report(
  handlers: ReturnType<typeof startLibrary>,
  mode: string,
  generation: number,
): Promise<unknown> {
  const handler = handlers.get("shell.reportViewMenu");
  if (handler === undefined) throw new Error("shell.reportViewMenu");
  return handler(
    { op: "submit", mode, epoch: 1, generation },
    { requestId: "r", senderWebContentsId: 4 },
  );
}

function checkedId(menu: FakeMenu): string | undefined {
  return plainSlots(menu).find((item) => item.checked === true)?.id;
}

function pressView(label: string): Promise<number> {
  const found = menuClick(label);
  const seen = control.clicks;
  void found();
  if (control.clicks === seen) throw new Error(label);
  return control.clickTask;
}

function pressCommand(label: string): void {
  const found = menuClick(label);
  const seen = control.clicks;
  void found();
  if (control.clicks !== seen) throw new Error(label);
}

function menuClick(label: string): () => void | Promise<void> {
  const found = walk(shell.template).find((item) => item.label === label);
  if (found?.click === undefined) throw new Error(label);
  return found.click;
}

function plainSlots(menu: FakeMenu): readonly FakeItem[] {
  return walk(menu).filter((item) => item.id?.startsWith("oi-view-"));
}

function walk(menu: FakeMenu): FakeItem[] {
  const found: FakeItem[] = [];
  for (const item of menu.items) {
    found.push(item);
    const nested = item.submenu;
    if (nested === undefined || nested === null) continue;
    found.push(...walk(nested));
  }
  return found;
}

function scriptFor(eventName: string): string {
  return `window.dispatchEvent(new Event(${JSON.stringify(eventName)}))`;
}

async function expectHandled(): Promise<void> {
  let unhandled = false;
  const onUnhandled = () => {
    unhandled = true;
  };
  process.on("unhandledRejection", onUnhandled);
  await new Promise((resolve) => setImmediate(resolve));
  process.off("unhandledRejection", onUnhandled);
  expect(unhandled).toBe(false);
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let finish = (): void => undefined;
  const promise = new Promise<void>((done) => {
    finish = () => {
      done();
    };
  });
  return {
    promise,
    resolve() {
      finish();
    },
  };
}

function manualWindow(id: number): {
  win: { webContents: { id: number; on: On }; on: On };
  emit: (name: string, ...args: unknown[]) => void;
} {
  const map = new Map<string, (...args: unknown[]) => void>();
  const on = (name: string, listener: (...args: unknown[]) => void) => {
    map.set(name, listener);
  };
  return {
    win: { webContents: { id, on }, on },
    emit(name, ...args) {
      map.get(name)?.(...args);
    },
  };
}

type On = (name: string, listener: (...args: unknown[]) => void) => void;

function windowStub(): {
  isDestroyed: () => boolean;
  webContents: {
    id: number;
    executeJavaScript: (script: string) => Promise<void>;
  };
} {
  return {
    isDestroyed: () => false,
    webContents: {
      id: 4,
      executeJavaScript(script: string) {
        shell.scripts.push(script);
        if (shell.rejectScript) return Promise.reject(new Error("js rejected"));
        return Promise.resolve();
      },
    },
  };
}

type TemplateEntry = {
  readonly role?: string;
  readonly label?: string;
  readonly submenu?: readonly TemplateItem[];
};

type TemplateItem = {
  readonly id?: string;
  readonly label?: string;
  readonly type?: string;
  readonly checked?: boolean;
  readonly enabled?: boolean;
  readonly accelerator?: string;
  readonly click?: () => void | Promise<void>;
};

function fullMenu(template: readonly TemplateEntry[]): FakeMenu {
  return { items: template.map((entry) => shapeEntry(entry)) };
}

function shapeEntry(entry: TemplateEntry): FakeItem {
  if (entry.role !== undefined) return { role: entry.role };
  const submenu = entry.submenu ?? [];
  const shaped: FakeItem = {
    submenu: {
      items: submenu
        .map((item) => shapeItem(item))
        .filter(
          (item) =>
            shell.mode !== "drop-slot" || item.id !== viewTranslationEvent,
        ),
    },
  };
  if (entry.label !== undefined) shaped.label = entry.label;
  return shaped;
}

function shapeItem(item: TemplateItem): FakeItem {
  const view = item.id?.startsWith("oi-view-") === true;
  const shaped: FakeItem = {
    type:
      shell.mode === "checkbox" && view ? "checkbox" : (item.type ?? "normal"),
    checked: shell.mode === "checked" && view ? true : (item.checked ?? false),
    submenu: null,
  };
  if (item.enabled !== undefined) shaped.enabled = item.enabled;
  if (item.accelerator !== undefined) shaped.accelerator = item.accelerator;
  if (item.id !== undefined) shaped.id = item.id;
  if (item.label !== undefined) shaped.label = item.label;
  if (item.click !== undefined) shaped.click = item.click;
  return shaped;
}

function impostor(): FakeMenu {
  return {
    items: [
      { id: viewOriginalEvent, label: "原文", type: "normal", checked: false },
      { id: viewBilingualEvent, label: "对照", type: "normal", checked: false },
      {
        id: viewTranslationEvent,
        label: "译文",
        type: "normal",
        checked: false,
      },
    ],
  };
}
