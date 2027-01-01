import type { TermsChangedPayload, TermsCommands } from "@oi/contracts";

export type TermsClient = TermsCommands & {
  onChanged(listener: (payload: TermsChangedPayload) => void): () => void;
};

export type TermsSidebarProps = {
  readonly client: TermsClient;
  readonly documentId: string;
  readonly onJumpToPage: (page: number) => void;
  readonly onOpenAiSettings: () => void;
  readonly onClose: () => void;
  readonly onCancelExtraction?:
    | ((jobId: string) => void | Promise<void>)
    | undefined;
};
