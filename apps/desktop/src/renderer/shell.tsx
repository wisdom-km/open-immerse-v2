import { LibraryApp } from "@oi/feature-library/app";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { flushSync } from "react-dom";

import {
  currentFocus,
  focusSettingsTrigger,
  restoreFocus,
} from "./focus-restore.js";
import {
  blockLibraryInput,
  focusLibrary,
  selectedTitle,
} from "./library-scene.js";
import { MarkdownShell } from "./markdown-shell.js";
import { ReaderTermsScreen } from "./reader-terms-screen.js";
import { EgressConsentHost } from "./egress-consent-host.js";
import { desktopReaderClient } from "./reader-client.js";
import {
  createReaderViewReporter,
  readViewMenuShell,
  type ReaderViewSlot,
} from "./reader-view-report.js";
import {
  desktopAiSettingsClient,
  desktopDiagnosticsClient,
  desktopEgressSettingsClient,
} from "./settings-client.js";
import { SettingsScreen } from "./settings-screen.js";
import {
  goToPageEvent,
  historyBackEvent,
  historyForwardEvent,
  openSettingsEvent,
  returnLibraryEvent,
  viewBilingualEvent,
  viewOriginalEvent,
  viewTranslationEvent,
  zoomActualEvent,
  zoomFitWidthEvent,
  zoomInEvent,
  zoomOutEvent,
} from "./shell-events.js";
import { useMarkdownReader } from "./use-markdown-reader.js";
import { useMarkdownRecent } from "./use-markdown-recent.js";

export { createReaderViewReporter, type ReaderViewSlot };

type MenuNav = {
  readonly back: () => void;
  readonly forward: () => void;
  readonly openGoTo: () => void;
  readonly zoomIn: () => void;
  readonly zoomOut: () => void;
  readonly zoomActual: () => void;
  readonly zoomFitWidth: () => void;
  readonly viewOriginal: () => void;
  readonly viewContrast: () => void;
  readonly viewTranslation: () => void;
};

export function Shell(): ReactElement {
  const [openId, setOpenId] = useState<string | undefined>(undefined);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusQaSettings, setFocusQaSettings] = useState(false);
  const [readerClient, setReaderClient] = useState(() => desktopReaderClient());
  const refreshReaderClient = useCallback(() => {
    setReaderClient(desktopReaderClient());
  }, []);
  const [aiClient] = useState(() => desktopAiSettingsClient());
  const [egressClient] = useState(() => desktopEgressSettingsClient());
  const [diagnosticsClient] = useState(() => desktopDiagnosticsClient());
  const [reportView] = useState(() =>
    createReaderViewReporter(readViewMenuShell),
  );
  const lastPdfMode = useRef<"original" | "contrast" | "translation">(
    "original",
  );
  const [title, setTitle] = useState("");
  const leaveRef = useRef<(() => void) | undefined>(undefined);
  const navRef = useRef<MenuNav | undefined>(undefined);
  const readerScrollRef = useRef<number | undefined>(undefined);
  const settingsFocusRef = useRef<HTMLElement | null>(null);
  const wasSettingsOpen = useRef(false);
  const recent = useMarkdownRecent();
  const markdown = useMarkdownReader(() => {
    void recent.refresh();
  });
  const wasMarkdownOpen = useRef(false);
  const bindLeave = useCallback((leave: (() => void) | undefined) => {
    leaveRef.current = leave;
  }, []);
  const bindNav = useCallback((nav: MenuNav | undefined) => {
    navRef.current = nav;
  }, []);
  const reading = openId !== undefined || markdown.open;
  const pdfMenuLive = openId !== undefined && !settingsOpen && !markdown.open;
  const reportPdfView = useCallback(
    (mode: ReaderViewSlot) => {
      if (mode !== "none") {
        lastPdfMode.current = mode;
      }
      if (pdfMenuLive) {
        reportView(mode);
      }
    },
    [pdfMenuLive, reportView],
  );
  useEffect(() => {
    if (!pdfMenuLive) {
      reportView("none");
      return;
    }
    reportView(lastPdfMode.current);
  }, [pdfMenuLive, reportView]);
  useEffect(() => blockLibraryInput(reading), [reading]);
  useEffect(() => {
    const wasOpen = wasMarkdownOpen.current;
    wasMarkdownOpen.current = markdown.open;
    if (wasOpen && !markdown.open && !settingsOpen) {
      focusLibrary();
    }
  }, [markdown.open, settingsOpen]);
  useLayoutEffect(() => {
    const closing = wasSettingsOpen.current && !settingsOpen;
    wasSettingsOpen.current = settingsOpen;
    if (settingsOpen) {
      return;
    }
    const saved = readerScrollRef.current;
    restoreReaderScroll(saved);
    const trigger = settingsFocusRef.current;
    settingsFocusRef.current = null;
    if (closing) {
      restoreFocus(trigger, [focusSettingsTrigger]);
    }
    const frame = requestAnimationFrame(() => {
      restoreReaderScroll(saved);
      if (closing) {
        restoreFocus(trigger, [focusSettingsTrigger]);
      }
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [settingsOpen]);
  useEffect(() => {
    const onEvent = (event: Event): void => {
      if (event.type === openSettingsEvent) {
        readerScrollRef.current = readReaderScroll();
        settingsFocusRef.current = currentFocus();
        flushSync(() => {
          setFocusQaSettings(false);
          setSettingsOpen(true);
        });
        return;
      }
      flushSync(() => {
        menuAction(event.type, leaveRef.current, navRef.current)?.();
      });
    };
    const names = [
      openSettingsEvent,
      returnLibraryEvent,
      historyBackEvent,
      historyForwardEvent,
      goToPageEvent,
      zoomInEvent,
      zoomOutEvent,
      zoomActualEvent,
      zoomFitWidthEvent,
      viewOriginalEvent,
      viewBilingualEvent,
      viewTranslationEvent,
    ];
    for (const name of names) window.addEventListener(name, onEvent);
    return () => {
      for (const name of names) window.removeEventListener(name, onEvent);
    };
  }, []);
  const libraryBlocked = settingsOpen || reading;
  return (
    <>
      <div
        hidden={settingsOpen ? true : undefined}
        inert={libraryBlocked ? true : undefined}
      >
        <LibraryApp
          markdownRecent={recent.items}
          onOpen={(id) => {
            setTitle(selectedTitle());
            setOpenId(id);
          }}
          onOpenMarkdown={markdown.openRecent}
          onRemoveMarkdownRecent={recent.remove}
          onRevealMarkdownRecent={recent.reveal}
          onMarkdownImportResult={markdown.onImportResult}
        />
      </div>
      {openId === undefined ? null : (
        <div
          className={settingsOpen ? "oi-under-settings" : undefined}
          inert={settingsOpen ? true : undefined}
        >
          <ReaderTermsScreen
            id={openId}
            title={title}
            client={readerClient}
            settingsOpen={settingsOpen}
            onBindLeave={bindLeave}
            onBindNav={bindNav}
            onReportView={reportPdfView}
            onOpenSettings={() => {
              readerScrollRef.current = readReaderScroll();
              settingsFocusRef.current = currentFocus();
              setFocusQaSettings(false);
              setSettingsOpen(true);
            }}
            onOpenAiSettings={() => {
              readerScrollRef.current = readReaderScroll();
              settingsFocusRef.current = currentFocus();
              setFocusQaSettings(false);
              setSettingsOpen(true);
            }}
            onOpenQaSettings={() => {
              readerScrollRef.current = readReaderScroll();
              settingsFocusRef.current = currentFocus();
              setFocusQaSettings(true);
              setSettingsOpen(true);
            }}
            onLeave={() => {
              leaveRef.current = undefined;
              navRef.current = undefined;
              setOpenId(undefined);
            }}
          />
        </div>
      )}
      {markdown.open ? (
        <MarkdownShell
          view={markdown.view}
          settingsOpen={settingsOpen}
          restoreScroll={markdown.restoreScroll}
          onBack={markdown.leave}
          onRevealInFolder={markdown.revealInFolder}
          onOpenExternal={markdown.openExternal}
          onBindLeave={bindLeave}
        />
      ) : null}
      {settingsOpen ? (
        <SettingsScreen
          ai={aiClient}
          egress={egressClient}
          diagnostics={diagnosticsClient}
          focusQa={focusQaSettings}
          onAiSaved={refreshReaderClient}
          onClose={() => {
            refreshReaderClient();
            setFocusQaSettings(false);
            setSettingsOpen(false);
          }}
        />
      ) : null}
      <EgressConsentHost />
    </>
  );
}

const zoomActions = {
  [zoomInEvent]: "zoomIn",
  [zoomOutEvent]: "zoomOut",
  [zoomActualEvent]: "zoomActual",
  [zoomFitWidthEvent]: "zoomFitWidth",
} as const;

function menuAction(
  type: string,
  leave: (() => void) | undefined,
  nav: MenuNav | undefined,
): (() => void) | undefined {
  if (type === returnLibraryEvent) return leave;
  if (type === historyBackEvent) return nav?.back;
  if (type === historyForwardEvent) return nav?.forward;
  if (type === goToPageEvent) return nav?.openGoTo;
  return viewCommand(type, nav) ?? zoomCommand(type, nav);
}

const viewActions = {
  [viewOriginalEvent]: "viewOriginal",
  [viewBilingualEvent]: "viewContrast",
  [viewTranslationEvent]: "viewTranslation",
} as const;

function viewCommand(
  type: string,
  nav: MenuNav | undefined,
): (() => void) | undefined {
  if (!Object.hasOwn(viewActions, type)) return undefined;
  return nav?.[viewActions[type as keyof typeof viewActions]];
}

function zoomCommand(
  type: string,
  nav: MenuNav | undefined,
): (() => void) | undefined {
  if (!Object.hasOwn(zoomActions, type)) return undefined;
  return nav?.[zoomActions[type as keyof typeof zoomActions]];
}

function readerColumn(): HTMLElement | undefined {
  const node = document.querySelector(".oi-reader-column");
  return node instanceof HTMLElement ? node : undefined;
}

function readReaderScroll(): number | undefined {
  return readerColumn()?.scrollTop;
}

function restoreReaderScroll(scrollTop: number | undefined): void {
  if (scrollTop === undefined) {
    return;
  }
  const column = readerColumn();
  if (column !== undefined) {
    column.scrollTop = scrollTop;
  }
}
