import type {
  Citation,
  MdDocument,
  QaAskRequest,
  QaAskResponse,
  QaMessage,
  QaSession,
  QaStreamSnapshot,
} from "@oi/contracts";
import type { Result } from "@oi/kernel";

export type QaClientError = Readonly<{ code: string }>;

export type QaAnswerView = Readonly<{
  snapshot: QaStreamSnapshot;
  closedDocuments: readonly MdDocument[];
}>;

export type QaClient = {
  listSessions(
    documentId: string,
  ): Promise<Result<readonly QaSession[], QaClientError>>;
  getSession(
    sessionId: string,
  ): Promise<
    Result<
      Readonly<{ session: QaSession; messages: readonly QaMessage[] }>,
      QaClientError
    >
  >;
  ask(request: QaAskRequest): Promise<Result<QaAskResponse, QaClientError>>;
  cancel(jobId: string): Promise<Result<{ jobId: string }, QaClientError>>;
  getSnapshot(input: {
    sessionId: string;
    messageId: string;
  }): Promise<Result<QaAnswerView, QaClientError>>;
  onAnswerDelta(listener: (view: QaAnswerView) => void): () => void;
};

export type AskPanelProps = {
  readonly client: QaClient;
  readonly documentId: string;
  readonly context: QaAskRequest["context"];
  readonly onJumpToCitation: (citation: Citation) => void;
  readonly onOpenSettings?: (() => void) | undefined;
};
