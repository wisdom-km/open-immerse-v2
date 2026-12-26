// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, expect, it, vi } from "vitest";

import {
  BACK_LABEL,
  LOST_PLACE,
  MISSING_DOCUMENT,
  UNREADABLE_PDF,
} from "../../src/ui/copy.js";
import type { ReaderClient } from "../../src/ui/reader-client.js";
import { ReaderScreen } from "../../src/ui/reader-screen.js";

afterEach(() => {
  vi.useRealTimers();
  navBinder.current = undefined;
  leaveBinder.current = undefined;
  cleanup();
});

const navBinder: {
  current?:
    | ((
        nav:
          | {
              back: () => void;
              forward: () => void;
              openGoTo: () => void;
            }
          | undefined,
      ) => void)
    | undefined;
} = {};

const leaveBinder: { current?: (() => void) | undefined } = {};

it("shows the lost-place line once and hides it after scrolling", async () => {
  render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={fakeClient({
        readPage() {
          return Promise.resolve({ ok: false as const, code: "rejected" });
        },
      })}
      onLeave={() => undefined}
    />,
  );
  expect(await screen.findByText(LOST_PLACE)).toBeTruthy();
  expect(screen.getAllByText(LOST_PLACE)).toHaveLength(1);
  expect(screen.getAllByRole("status").map((node) => node.textContent)).toEqual(
    ["", "", LOST_PLACE],
  );
  expect(document.querySelector(".oi-reader-zoom")?.textContent).toBe("");
  fireEvent.scroll(column());
  expect(screen.queryByText(LOST_PLACE)).toBeNull();
  expect(document.querySelector(".oi-reader-zoom")?.textContent).toBe("");
  expect(document.querySelector(".oi-reader-live")?.textContent).toBe("");
});

it("does not show the lost-place line after a successful read", async () => {
  render(screenFor(fakeClient({})));
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  expect(screen.queryByText(LOST_PLACE)).toBeNull();
  expect(document.querySelector(".oi-reader-chip")).toBeNull();
  expect(barSlots()).toBe("gap");
  expect(screen.queryByRole("button", { name: BACK_LABEL })).toBeNull();
  expect(screen.queryByRole("button", { name: "后退" })).toBeNull();
  expect(screen.queryByRole("button", { name: "前进" })).toBeNull();
  expect(screen.queryByRole("button", { name: "放大" })).toBeNull();
  expect(screen.queryByRole("combobox", { name: "缩放" })).toBeNull();
  expect(screen.queryByRole("radiogroup", { name: "栏位" })).toBeNull();
  expect(document.querySelector(".oi-reader")?.getAttribute("style")).toContain(
    "#EEEBE4",
  );
  expect(document.body.textContent).not.toMatch(/解析|已保存|原文件没有被修改/);
});

it("shows the missing and unreadable sentences without a diagnostic button", async () => {
  const missing = render(screenFor(failOpen("not_found")));
  expect(await screen.findByText(MISSING_DOCUMENT)).toBeTruthy();
  expect(screen.getByRole("heading", { name: "无法打开此文件" })).toBeTruthy();
  missing.unmount();
  render(screenFor(failOpen("handler_threw")));
  expect(await screen.findByText(UNREADABLE_PDF)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "导出诊断包…" })).toBeNull();
  expect(screen.queryByRole("button", { name: "打开文件…" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Aa" })).toBeNull();
});

it("keeps history back from leaving and the file menu still writes the page", async () => {
  const writes: number[] = [];
  const revokes: string[] = [];
  let left = 0;
  let back: (() => void) | undefined;
  navBinder.current = (nav) => {
    back = nav?.back;
  };
  render(
    screenFor(
      fakeClient({
        writePage(_id, _generation, page) {
          writes.push(page);
          return Promise.resolve();
        },
        revoke(id) {
          revokes.push(id);
          return Promise.resolve();
        },
      }),
      () => {
        left += 1;
      },
    ),
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  expect(writes).toEqual([]);
  layOut(1);
  fireEvent.keyDown(window, { key: "ArrowLeft", altKey: true });
  expect(revokes).toEqual([]);
  back?.();
  expect(revokes).toEqual([]);
  expect(writes).toEqual([]);
  expect(left).toBe(0);
  leaveReader();
  await waitFor(() => {
    expect(revokes).toEqual(["paper"]);
  });
  expect(writes).toEqual([1]);
  expect(left).toBe(1);
});

it("replaces the visible page before a jump, then forward returns", async () => {
  let left = 0;
  let nav: { back: () => void; forward: () => void } | undefined;
  navBinder.current = (next) => {
    nav = next;
  };
  const view = render(
    screenFor(fakeClient({}), () => {
      left += 1;
    }),
  );
  await screen.findByRole("button", { name: /转到页码/ });
  vi.useFakeTimers();
  const live = document.querySelector(".oi-reader-live");
  if (!(live instanceof HTMLElement)) {
    throw new Error("live");
  }
  expect(document.querySelector(".oi-reader-zoom")?.textContent).toBe("");
  expect(live.textContent).toBe("");
  layOut(2);
  jump("3");
  expect(pageText()).toBe("第 3 / 3 页");
  expect(live.textContent).toBe("第 3 / 3 页");
  step(() => {
    nav?.back();
  });
  expect(pageText()).toBe("第 2 / 3 页");
  expect(live.textContent).toBe("第 2 / 3 页");
  jump("2");
  expect(live.textContent).toBe("第 2 / 3 页");
  step(() => {
    nav?.forward();
  });
  expect(pageText()).toBe("第 3 / 3 页");
  column().dispatchEvent(new Event("scrollend", { bubbles: true }));
  expect(live.textContent).toBe("第 3 / 3 页");
  expect(left).toBe(0);
  leaveReader();
  expect(left).toBe(1);
  fireEvent.click(screen.getByRole("button", { name: /转到页码/ }));
  enterPage("1");
  expect(live.textContent).toBe("");
  expect(vi.getTimerCount()).toBe(1);
  view.unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it("writes a changed page only after scrollend", async () => {
  const writes: number[] = [];
  render(
    screenFor(
      fakeClient({
        readPage(id, generation) {
          return Promise.resolve({
            ok: true as const,
            id,
            generation,
            progressPage: 1,
          });
        },
        writePage(_id, _generation, page) {
          writes.push(page);
          return Promise.resolve();
        },
      }),
    ),
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  expect(writes).toEqual([]);
  layOut(2);
  column().dispatchEvent(new Event("scrollend", { bubbles: true }));
  await waitFor(() => {
    expect(writes).toEqual([2]);
  });
  expect(screen.getByText("第 2 / 3 页")).toBeTruthy();
});

it("leaves through the bound menu callback", async () => {
  const revokes: string[] = [];
  let leave: (() => void) | undefined;
  render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={fakeClient({
        revoke(id) {
          revokes.push(id);
          return Promise.resolve();
        },
      })}
      onBindLeave={(next) => {
        leave = next;
      }}
      onLeave={() => undefined}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  await waitFor(() => {
    expect(typeof leave).toBe("function");
  });
  layOut(1);
  leave?.();
  await waitFor(() => {
    expect(revokes).toEqual(["paper"]);
  });
});

it("steps back from the menu when history exists and does not leave", async () => {
  let left = 0;
  let back: (() => void) | undefined;
  navBinder.current = (nav) => {
    back = nav?.back;
  };
  render(
    screenFor(fakeClient({}), () => {
      left += 1;
    }),
  );
  await screen.findByRole("button", { name: /转到页码/ });
  vi.useFakeTimers();
  layOut(2);
  jump("3");
  back?.();
  paintFrame();
  expect(pageText()).toBe("第 2 / 3 页");
  expect(left).toBe(0);
});

it("focuses the page field when the menu opens it", async () => {
  let openGoTo: (() => void) | undefined;
  navBinder.current = (nav) => {
    openGoTo = nav?.openGoTo;
  };
  render(screenFor(fakeClient({})));
  await screen.findByRole("button", { name: /转到页码/ });
  // 框先挂上，焦点在效果里补。打开句柄若还没接上，这次打开不起作用，下一拍再试。
  await waitFor(() => {
    act(() => {
      openGoTo?.();
    });
    expect(screen.getByRole("textbox")).toBe(document.activeElement);
  });
});

it("keeps canvas pixels when leave unmounts before the microtask", async () => {
  const { canvas } = await leaveCanvas((view) => {
    view.unmount();
  });
  expect(canvas.width).toBe(8);
});

it("zeros a canvas after the restore microtask when the screen stays up", async () => {
  const { canvas, view } = await leaveCanvas(() => undefined);
  await Promise.resolve();
  view.unmount();
  expect(canvas.width).toBe(0);
});

it("revokes when the menu calls the callback captured before the page is shown", async () => {
  const revokes: string[] = [];
  const writes: number[] = [];
  let first: (() => void) | undefined;
  render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={fakeClient({
        writePage(_id, _generation, page) {
          writes.push(page);
          return Promise.resolve();
        },
        revoke(id) {
          revokes.push(id);
          return Promise.resolve();
        },
      })}
      onBindLeave={(next) => {
        if (next !== undefined && first === undefined) {
          first = next;
        }
      }}
      onLeave={() => undefined}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  layOut(1);
  const captured = first;
  expect(typeof captured).toBe("function");
  captured?.();
  await waitFor(() => {
    expect(revokes).toEqual(["paper"]);
  });
  expect(writes).toEqual([1]);
});

it("revokes when the file menu leaves", async () => {
  const revokes: string[] = [];
  const writes: number[] = [];
  let left = 0;
  render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={fakeClient({
        writePage(_id, _generation, page) {
          writes.push(page);
          return Promise.resolve();
        },
        revoke(id) {
          revokes.push(id);
          return Promise.resolve();
        },
      })}
      onBindLeave={(next) => {
        leaveBinder.current = next;
      }}
      onLeave={() => {
        left += 1;
      }}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  layOut(1);
  leaveReader();
  await waitFor(() => {
    expect(revokes).toEqual(["paper"]);
  });
  expect(writes).toEqual([1]);
  expect(left).toBe(1);
});

it("revokes and closes a pdf that finishes opening after leave", async () => {
  let release: ((pdf: ReturnType<typeof openedPdf>) => void) | undefined;
  const calls: string[] = [];
  render(
    screenFor(
      fakeClient({
        openPdf() {
          calls.push("open");
          return new Promise((resolve) => {
            release = resolve;
          });
        },
        revoke() {
          calls.push("revoke");
          return Promise.resolve();
        },
      }),
    ),
  );
  await waitFor(() => {
    expect(calls).toEqual(["open"]);
  });
  leaveReader();
  release?.(
    openedPdf(() => {
      calls.push("close");
    }),
  );
  await waitFor(() => {
    expect(calls).toEqual(["open", "revoke", "close"]);
  });
  expect(screen.queryByText("第 1 / 3 页")).toBeNull();
});

it("shows the unreadable sentence when opening throws", async () => {
  render(
    screenFor(
      fakeClient({
        openDocument() {
          return Promise.reject(new Error("ipc"));
        },
      }),
    ),
  );
  expect(await screen.findByText(UNREADABLE_PDF)).toBeTruthy();
});

it("closes the first pdf when the screen effect runs twice", async () => {
  const opened: number[] = [];
  const closed: number[] = [];
  const revoked: string[] = [];
  render(
    <StrictMode>
      <ReaderScreen
        id="paper"
        title="Paper"
        client={fakeClient({
          openPdf() {
            const generation = opened.length + 1;
            opened.push(generation);
            return Promise.resolve(
              openedPdf(() => {
                closed.push(generation);
              }),
            );
          },
          revoke(id) {
            revoked.push(id);
            return Promise.resolve();
          },
        })}
        onBindLeave={(next) => {
          leaveBinder.current = next;
        }}
        onLeave={() => undefined}
      />
    </StrictMode>,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  await waitFor(() => {
    expect(closed).toEqual([1]);
  });
  expect(opened).toEqual([1, 2]);
  expect(revoked).toEqual(["paper"]);
  layOut(1);
  leaveReader();
  await waitFor(() => {
    expect(closed).toEqual([1, 2]);
  });
  expect(revoked).toEqual(["paper", "paper"]);
});

it("writes, revokes, then closes the pdf when leaving", async () => {
  const order: string[] = [];
  render(
    screenFor(
      fakeClient({
        writePage() {
          order.push("write");
          return Promise.resolve();
        },
        revoke() {
          order.push("revoke");
          return Promise.resolve();
        },
        openPdf() {
          return Promise.resolve({
            pageCount: 3,
            paint,
            cancel,
            close() {
              order.push("close");
              return Promise.resolve();
            },
          });
        },
      }),
    ),
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  layOut(1);
  leaveReader();
  expect(order).toEqual(["write", "revoke", "close"]);
});

it("closes the pdf once per open across repeated visits", async () => {
  let opens = 0;
  const closes: number[] = [];
  const client = fakeClient({
    openPdf() {
      opens += 1;
      return Promise.resolve({
        pageCount: 3,
        paint,
        cancel,
        close() {
          closes.push(opens);
          return Promise.resolve();
        },
      });
    },
  });
  const view = render(screenFor(client, () => undefined, "paper-0", "Title 0"));
  for (let round = 0; round < 4; round += 1) {
    if (round > 0) {
      view.rerender(
        screenFor(
          client,
          () => undefined,
          `paper-${String(round)}`,
          `Title ${String(round)}`,
        ),
      );
    }
    expect(
      await screen.findByRole("heading", { name: `Title ${String(round)}` }),
    ).toBeTruthy();
    expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
    leaveReader();
    await waitFor(() => {
      expect(closes).toHaveLength(round + 1);
    });
  }
  expect(opens).toBe(4);
  expect(closes).toEqual([1, 2, 3, 4]);
});

it("closes the pdf when the screen unmounts", async () => {
  let closes = 0;
  const view = render(
    screenFor(
      fakeClient({
        openPdf() {
          return Promise.resolve({
            pageCount: 3,
            paint,
            cancel,
            close() {
              closes += 1;
              return Promise.resolve();
            },
          });
        },
      }),
    ),
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  view.unmount();
  expect(closes).toBe(1);
});

it("keeps the new title when an older open resolves later", async () => {
  let releaseFirst: ((value: number) => void) | undefined;
  const first = new Promise<number>((resolve) => {
    releaseFirst = resolve;
  });
  const client = fakeClient({
    readPage(id, generation) {
      if (id === "first") {
        return first.then((page) => ({
          ok: true as const,
          id,
          generation,
          progressPage: page,
        }));
      }
      return Promise.resolve({
        ok: true as const,
        id,
        generation,
        progressPage: 1,
      });
    },
  });
  const view = render(screenFor(client, () => undefined, "first", "First"));
  view.rerender(screenFor(client, () => undefined, "second", "Second"));
  releaseFirst?.(4);
  expect(await screen.findByText("Second")).toBeTruthy();
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  expect(screen.queryByText("第 4 / 3 页")).toBeNull();
});

async function leaveCanvas(onLeave: (view: { unmount: () => void }) => void) {
  let leave: (() => void) | undefined;
  const view = render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={fakeClient({})}
      onBindLeave={(next) => {
        leave = next;
      }}
      onLeave={() => {
        onLeave(view);
      }}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  const canvas = drawnCanvas();
  leave?.();
  return { canvas, view };
}

function drawnCanvas(): HTMLCanvasElement {
  const canvas = document.querySelector("canvas");
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error("canvas");
  }
  canvas.width = 8;
  return canvas;
}

function pageText(): string | null {
  return screen.getByRole("button", { name: /转到页码/ }).textContent;
}
function paintFrame(): void {
  void act(() => vi.advanceTimersToNextFrame());
}
function step(run: () => void): void {
  act(run);
  paintFrame();
}
function leaveReader(): void {
  const leave = leaveBinder.current;
  if (leave === undefined) throw new Error("leave");
  leave();
}
function enterPage(value: string): void {
  const field = screen.getByRole("textbox");
  fireEvent.change(field, { target: { value } });
  fireEvent.keyDown(field, { key: "Enter" });
}
function jump(value: string): void {
  fireEvent.click(screen.getByRole("button", { name: /转到页码/ }));
  enterPage(value);
  paintFrame();
}
function barSlots(): string {
  return [...document.querySelectorAll(".oi-reader-gap")]
    .map((node) => node.className.replace("oi-reader-", ""))
    .join(" ");
}

function screenFor(
  client: ReaderClient,
  onLeave: () => void = () => undefined,
  id = "paper",
  title = "Paper",
) {
  return (
    <ReaderScreen
      id={id}
      title={title}
      client={client}
      onLeave={onLeave}
      onBindLeave={(next) => {
        leaveBinder.current = next;
      }}
      onBindNav={navBinder.current}
    />
  );
}

function failOpen(code: string): ReaderClient {
  return fakeClient({
    openDocument() {
      return Promise.resolve({ ok: false as const, code });
    },
  });
}

function column(): HTMLElement {
  const node = document.querySelector(".oi-reader-column");
  if (!(node instanceof HTMLElement)) {
    throw new Error("column");
  }
  return node;
}

function layOut(winner: number): void {
  const node = column();
  Object.defineProperties(node, {
    clientWidth: { configurable: true, value: 100 },
    clientHeight: { configurable: true, value: 100 },
  });
  node.getBoundingClientRect = () => box(0, 100);
  for (const article of node.querySelectorAll("article")) {
    const page = Number(article.getAttribute("data-page"));
    article.getBoundingClientRect = () => box(0, page === winner ? 80 : 20);
  }
}

function box(top: number, bottom: number): DOMRect {
  return {
    top,
    bottom,
    left: 0,
    right: 100,
    width: 100,
    height: bottom - top,
    x: 0,
    y: top,
    toJSON() {
      return {};
    },
  };
}

function openedPdf(onClose: () => void): {
  pageCount: number;
  paint: () => Promise<void>;
  cancel: () => void;
  close: () => Promise<void>;
} {
  return {
    pageCount: 3,
    paint,
    cancel,
    close() {
      onClose();
      return Promise.resolve();
    },
  };
}

function paint(): Promise<void> {
  return Promise.resolve();
}

function cancel(): void {
  return undefined;
}

function close(): Promise<void> {
  return Promise.resolve();
}

function fakeClient(over: Partial<ReaderClient>): ReaderClient {
  return {
    openDocument() {
      return Promise.resolve({ ok: true as const });
    },
    bind(id) {
      return Promise.resolve({
        ok: true as const,
        id,
        assetId: "asset",
        generation: 1,
      });
    },
    readPage(id, generation) {
      return Promise.resolve({
        ok: true as const,
        id,
        generation,
        progressPage: 1,
      });
    },
    writePage() {
      return Promise.resolve();
    },
    revoke() {
      return Promise.resolve();
    },
    readParseCapabilities() {
      return Promise.resolve({
        ok: true as const,
        state: "configured" as const,
      });
    },
    openPdf() {
      return Promise.resolve({ pageCount: 3, paint, cancel, close });
    },
    ...over,
  };
}
