import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from "react";

import type { DocTerm } from "@oi/contracts";

import { sortDocTerms } from "../pure.js";
import { ConsentDialog } from "./consent-dialog.js";
import { TERMS_BLANK_TARGET, TERMS_CLOSE, TERMS_TITLE } from "./copy.js";
import { DeleteConfirmDialog } from "./delete-confirm-dialog.js";
import {
  matchesFilter,
  matchesScope,
  type GlossaryScopeFilter,
} from "./display.js";
import { isImeEvent, isTypingTarget } from "./keyboard.js";
import { handleSidebarKey } from "./sidebar-keys.js";
import { StatusBanner } from "./status-banner.js";
import { TermDetail } from "./term-detail.js";
import type { TermsSidebarProps } from "./terms-client.js";
import { TermsList, type TermSortChoice } from "./terms-list.js";
import {
  glossaryNote,
  glossaryTarget,
  useTermsSession,
} from "./use-terms-session.js";

export function TermsSidebar(props: TermsSidebarProps): ReactElement {
  const session = useTermsSession(props.client, props.documentId);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<GlossaryScopeFilter>("all");
  const [sort, setSort] = useState<TermSortChoice>("frequency");
  const [openId, setOpenId] = useState<string | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [adding, setAdding] = useState(false);
  const [target, setTarget] = useState("");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | undefined>(undefined);
  const [conflictTarget, setConflictTarget] = useState<string | undefined>(
    undefined,
  );
  const [deleting, setDeleting] = useState(false);
  const filterRef = useRef<HTMLInputElement | null>(null);
  const terms = session.state?.terms ?? [];
  const visible = useMemo(() => {
    const filtered = terms.filter(
      (term) => matchesFilter(term, query) && matchesScope(term, scope),
    );
    return sortDocTerms(filtered, sort);
  }, [terms, query, scope, sort]);
  const openTerm = terms.find((term) => term.termId === openId);

  const openDetail = (term: DocTerm): void => {
    setOpenId(term.termId);
    setSelectedId(term.termId);
    setAdding(false);
    setFormError(undefined);
    setConflictTarget(undefined);
    setTarget(glossaryTarget(session.glossary, term));
    setNote(glossaryNote(session.glossary, term));
  };

  const saveGlossary = async (
    term: DocTerm,
    nextTarget: string,
  ): Promise<void> => {
    if (nextTarget.trim() === "") {
      setFormError(TERMS_BLANK_TARGET);
      return;
    }
    setFormError(undefined);
    if (term.inGlossary) {
      const updated = await props.client.updateGlossaryEntry({
        source: term.surface,
        target: nextTarget.trim(),
        ...(note.trim() === "" ? {} : { note: note.trim() }),
      });
      if (!updated.ok) {
        setFormError(TERMS_BLANK_TARGET);
        return;
      }
      session.markRetranslate();
      await session.reload();
      return;
    }
    const added = await props.client.addGlossaryEntry({
      source: term.surface,
      target: nextTarget.trim(),
    });
    if (!added.ok) {
      setFormError(TERMS_BLANK_TARGET);
      return;
    }
    if (added.value.kind === "conflict") {
      setConflictTarget(added.value.existingTarget);
      return;
    }
    setAdding(false);
    session.markRetranslate();
    await session.reload();
  };

  const confirmDelete = async (term: DocTerm): Promise<void> => {
    const deleted = await props.client.deleteGlossaryEntry({
      source: term.surface,
    });
    setDeleting(false);
    if (deleted.ok) {
      session.markRetranslate();
      await session.reload();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (isImeEvent(event.nativeEvent) || isTypingTarget(event.target)) {
      return;
    }
    handleSidebarKey(event, {
      visible,
      selectedId,
      openId,
      deleting,
      consent: session.state?.status === "needs_consent",
      setSelectedId,
      openDetail,
      closeDetail: () => {
        setOpenId(undefined);
      },
      onClose: props.onClose,
    });
  };

  return (
    <aside aria-label={TERMS_TITLE} onKeyDown={onKeyDown}>
      <header>
        <h2>{TERMS_TITLE}</h2>
        <button type="button" onClick={props.onClose}>
          {TERMS_CLOSE}
        </button>
      </header>
      <StatusBanner
        state={session.state}
        loadError={session.loadError}
        onExtract={() => {
          void session.startExtract();
        }}
        onRetry={() => {
          void session.startExtract();
        }}
        onOpenAiSettings={props.onOpenAiSettings}
        onCancelExtraction={() => {
          const jobId =
            session.state?.status === "extracting"
              ? session.state.jobId
              : undefined;
          if (jobId !== undefined) {
            void props.onCancelExtraction?.(jobId);
          }
        }}
      />
      {openTerm === undefined ? (
        <TermsList
          terms={visible}
          query={query}
          scope={scope}
          sort={sort}
          selectedId={selectedId}
          filterRef={filterRef}
          onQuery={setQuery}
          onScope={setScope}
          onSort={setSort}
          onOpen={(termId) => {
            const term = terms.find((item) => item.termId === termId);
            if (term !== undefined) {
              openDetail(term);
            }
          }}
        />
      ) : (
        <TermDetail
          term={openTerm}
          adding={adding}
          target={target}
          note={note}
          formError={formError}
          conflictTarget={conflictTarget}
          retranslate={session.retranslate}
          onBack={() => {
            setOpenId(undefined);
          }}
          onJump={() => {
            props.onJumpToPage(openTerm.firstOccurrence.page);
          }}
          onStartAdd={() => {
            if (openTerm.translation === null || openTerm.translation === "") {
              setAdding(true);
              setTarget("");
              return;
            }
            setTarget(openTerm.translation);
            void saveGlossary(openTerm, openTerm.translation);
          }}
          onTarget={setTarget}
          onNote={setNote}
          onSave={() => {
            void saveGlossary(openTerm, target);
          }}
          onAskDelete={() => {
            setDeleting(true);
          }}
        />
      )}
      {session.state?.status === "needs_consent" ? (
        <ConsentDialog
          quote={session.state.quote}
          onCancel={() => {
            void session.answerConsent("cancel");
          }}
          onOnce={() => {
            void session.answerConsent("once");
          }}
          onAlways={() => {
            void session.answerConsent("always_vendor");
          }}
        />
      ) : null}
      {deleting && openTerm !== undefined ? (
        <DeleteConfirmDialog
          surface={openTerm.surface}
          onCancel={() => {
            setDeleting(false);
          }}
          onConfirm={() => {
            void confirmDelete(openTerm);
          }}
        />
      ) : null}
    </aside>
  );
}
