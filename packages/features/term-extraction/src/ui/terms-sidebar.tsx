import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from "react";

import type { DocTerm } from "@oi/contracts";

import { sortDocTerms } from "../pure.js";
import { ConsentDialog } from "./consent-dialog.js";
import {
  TERMS_BLANK_TARGET,
  TERMS_CLOSE,
  TERMS_DELETE_FAILED,
  TERMS_TITLE,
} from "./copy.js";
import { DeleteConfirmDialog } from "./delete-confirm-dialog.js";
import {
  matchesFilter,
  matchesScope,
  type GlossaryScopeFilter,
} from "./display.js";
import { saveGlossaryChange } from "./glossary-save.js";
import { isImeEvent, isTypingTarget } from "./keyboard.js";
import { handleSidebarKey } from "./sidebar-keys.js";
import { StatusBanner } from "./status-banner.js";
import { TermDetail } from "./term-detail.js";
import type { TermsSidebarProps } from "./terms-client.js";
import { TermsList, type TermSortChoice } from "./terms-list.js";
import {
  findGlossaryEntry,
  glossaryNote,
  glossaryTarget,
  useTermsSession,
} from "./use-terms-session.js";

export function TermsSidebar(props: TermsSidebarProps): ReactElement {
  return <TermsSidebarBody key={props.documentId} {...props} />;
}

function TermsSidebarBody(props: TermsSidebarProps): ReactElement {
  const session = useTermsSession(props.client, props.documentId);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<GlossaryScopeFilter>("all");
  const [sort, setSort] = useState<TermSortChoice>("frequency");
  const [openId, setOpenId] = useState<string | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [adding, setAdding] = useState(false);
  const [editingExisting, setEditingExisting] = useState(false);
  const [target, setTarget] = useState("");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | undefined>(undefined);
  const [conflictTarget, setConflictTarget] = useState<string | undefined>(
    undefined,
  );
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | undefined>(undefined);
  const filterRef = useRef<HTMLInputElement | null>(null);
  const backRef = useRef<HTMLButtonElement | null>(null);
  const deleteRef = useRef<HTMLButtonElement | null>(null);
  const formDirty = useRef(false);
  const terms = session.state?.terms ?? [];
  const visible = useMemo(() => {
    const filtered = terms.filter(
      (term) => matchesFilter(term, query) && matchesScope(term, scope),
    );
    return sortDocTerms(filtered, sort);
  }, [terms, query, scope, sort]);
  const openTerm = terms.find((term) => term.termId === openId);

  useEffect(() => {
    if (openId !== undefined) {
      backRef.current?.focus();
    }
  }, [openId]);

  useEffect(() => {
    if (openTerm === undefined || formDirty.current) {
      return;
    }
    setTarget(glossaryTarget(session.glossary, openTerm));
    setNote(glossaryNote(session.glossary, openTerm));
  }, [openTerm, session.glossary]);

  const closeDetail = (): void => {
    const id = selectedId;
    setOpenId(undefined);
    setAdding(false);
    setEditingExisting(false);
    setFormError(undefined);
    setConflictTarget(undefined);
    queueMicrotask(() => {
      focusTermRow(id);
    });
  };

  const openDetail = (term: DocTerm): void => {
    formDirty.current = false;
    setOpenId(term.termId);
    setSelectedId(term.termId);
    setAdding(false);
    setEditingExisting(false);
    setFormError(undefined);
    setConflictTarget(undefined);
    setTarget(glossaryTarget(session.glossary, term));
    setNote(glossaryNote(session.glossary, term));
  };

  const saveGlossary = async (
    term: DocTerm,
    nextTarget: string,
  ): Promise<void> => {
    const updating = term.inGlossary || editingExisting;
    let glossary = session.glossary;
    if (updating && findGlossaryEntry(glossary, term) === undefined) {
      glossary = await session.reload();
    }
    const saved = await saveGlossaryChange({
      client: props.client,
      term,
      glossary,
      target: nextTarget,
      note: formDirty.current ? note : glossaryNote(glossary, term) || note,
      updating,
    });
    if (saved.kind === "blank") {
      setFormError(TERMS_BLANK_TARGET);
      return;
    }
    if (saved.kind === "failed") {
      setFormError(saved.message);
      return;
    }
    if (saved.kind === "conflict") {
      setConflictTarget(saved.existingTarget);
      formDirty.current = false;
      await session.reload();
      return;
    }
    setAdding(false);
    setEditingExisting(false);
    setConflictTarget(undefined);
    setFormError(undefined);
    session.markRetranslate();
    await session.reload();
  };

  const confirmDelete = async (term: DocTerm): Promise<void> => {
    try {
      const found = findGlossaryEntry(session.glossary, term);
      const deleted = await props.client.deleteGlossaryEntry({
        source: found?.source ?? term.surface,
      });
      if (!deleted.ok) {
        setDeleteError(TERMS_DELETE_FAILED);
        return;
      }
    } catch {
      setDeleteError(TERMS_DELETE_FAILED);
      return;
    }
    setDeleting(false);
    setDeleteError(undefined);
    session.markRetranslate();
    await session.reload();
    queueMicrotask(() => {
      backRef.current?.focus();
    });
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
      closeDetail,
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
      {session.glossaryError !== undefined ? (
        <p role="status">{session.glossaryError}</p>
      ) : null}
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
          editingExisting={editingExisting}
          target={target}
          note={note}
          formError={formError}
          conflictTarget={conflictTarget}
          retranslate={session.retranslate}
          backRef={backRef}
          deleteRef={deleteRef}
          onBack={closeDetail}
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
          onEditConflict={() => {
            formDirty.current = false;
            setEditingExisting(true);
            setAdding(true);
            setTarget(
              conflictTarget ?? glossaryTarget(session.glossary, openTerm),
            );
            setNote(glossaryNote(session.glossary, openTerm));
            setFormError(undefined);
          }}
          onTarget={(value) => {
            formDirty.current = true;
            setTarget(value);
          }}
          onNote={(value) => {
            formDirty.current = true;
            setNote(value);
          }}
          onSave={() => {
            void saveGlossary(openTerm, target);
          }}
          onAskDelete={() => {
            setDeleteError(undefined);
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
          error={deleteError}
          onCancel={() => {
            setDeleting(false);
            setDeleteError(undefined);
            queueMicrotask(() => {
              deleteRef.current?.focus();
            });
          }}
          onConfirm={() => {
            void confirmDelete(openTerm);
          }}
        />
      ) : null}
    </aside>
  );
}

function focusTermRow(termId: string | undefined): void {
  if (termId === undefined) {
    return;
  }
  const node = document.querySelector(`[data-term-id="${CSS.escape(termId)}"]`);
  if (node instanceof HTMLElement) {
    node.focus();
  }
}
