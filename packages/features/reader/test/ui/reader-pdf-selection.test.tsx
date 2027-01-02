// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { COPY_LABEL, WRITE_NOTE_LABEL } from "../../src/ui/copy.js";
import type { ReaderClient } from "../../src/ui/reader-client.js";
import type { ReaderSelection } from "../../src/ui/reader-selection.js";
import { ReaderScreen } from "../../src/ui/reader-screen.js";

afterEach(() => {
  cleanup();
});

it("opens the selection toolbar from PDF text layer quote page and bbox", async () => {
  const onWriteNote = vi.fn<(selection: ReaderSelection) => void>();
  render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client()}
      onLeave={() => undefined}
      onWriteNote={onWriteNote}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  const quote = (await screen.findAllByText("Selectable PDF"))[0];
  if (quote === undefined) {
    throw new Error("quote");
  }
  const range = document.createRange();
  range.selectNodeContents(quote);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  document.dispatchEvent(new Event("selectionchange"));
  expect(await screen.findByRole("toolbar")).toBeTruthy();
  expect(screen.getByRole("button", { name: WRITE_NOTE_LABEL })).toBeTruthy();
  expect(screen.getByRole("button", { name: COPY_LABEL })).toBeTruthy();
  screen.getByRole("button", { name: WRITE_NOTE_LABEL }).click();
  expect(onWriteNote).toHaveBeenCalled();
  const picked = onWriteNote.mock.calls[0]?.[0];
  expect(picked?.text).toBe("Selectable PDF");
  expect(picked?.page).toBe(1);
  expect(picked?.bbox?.width).toEqual(expect.any(Number));
  expect(picked?.bbox?.height).toEqual(expect.any(Number));
});

it("renders a text layer beside each painted PDF canvas", async () => {
  render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client()}
      onLeave={() => undefined}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  const layers = document.querySelectorAll(".oi-reader-text-layer");
  expect(layers.length).toBeGreaterThan(0);
  expect(document.querySelector(".oi-reader-page canvas")).toBeTruthy();
});

function client(): ReaderClient {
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
      return Promise.resolve({
        pageCount: 3,
        paint: (_page, _canvas, _zoom, textLayer) => {
          if (textLayer !== undefined) {
            const span = document.createElement("span");
            span.textContent = "Selectable PDF";
            textLayer.append(span);
          }
          return Promise.resolve();
        },
        cancel: () => undefined,
        close: () => Promise.resolve(),
      });
    },
  };
}
