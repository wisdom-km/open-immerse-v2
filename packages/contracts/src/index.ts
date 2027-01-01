export type {
  AssetId,
  BlockId,
  CitationId,
  DocumentId,
  IdInvalid,
  IdKind,
  JobId,
  NoteId,
  PageRevisionId,
  QaMessageId,
  QaSessionId,
  ReservationId,
} from "./ids.js";
export {
  parseAssetId,
  parseBlockId,
  parseCitationId,
  parseDocumentId,
  parseJobId,
  parseNoteId,
  parsePageRevisionId,
  parseQaMessageId,
  parseQaSessionId,
  parseReservationId,
} from "./ids.js";
export type {
  BibliographicRecord,
  Citation,
  ContentAnchor,
  LocatedCitation,
  QuoteLocator,
  UnverifiedCitation,
} from "./citation.js";
export {
  bibliographicRecordSchema,
  citationSchema,
  contentAnchorSchema,
  quoteLocatorSchema,
} from "./citation.js";
export type {
  Note,
  NoteAnchorStatus,
  NotesCreateRequest,
  NotesDeleteRequest,
  NotesExportMarkdownRequest,
  NotesGetByIdsRequest,
  NotesListRequest,
  NotesReanchorRequest,
  NotesUpdateRequest,
} from "./notes.js";
export {
  noteAnchorStatusSchema,
  noteSchema,
  notesCreateRequestSchema,
  notesDeleteRequestSchema,
  notesDeleteResponseSchema,
  notesExportMarkdownRequestSchema,
  notesExportMarkdownResponseSchema,
  notesGetByIdsRequestSchema,
  notesListRequestSchema,
  notesReanchorRequestSchema,
  notesReanchorResponseSchema,
  notesUpdateRequestSchema,
} from "./notes.js";
export type {
  QaAskRequest,
  QaAskResponse,
  QaContext,
  QaMessage,
  QaMessageRole,
  QaSession,
  QaStreamSnapshot,
  QaTurnError,
  QaTurnStatus,
} from "./qa.js";
export {
  qaAskRequestSchema,
  qaAskResponseSchema,
  qaCancelRequestSchema,
  qaCancelResponseSchema,
  qaContextSchema,
  qaGetSessionRequestSchema,
  qaGetSessionResponseSchema,
  qaGetSnapshotRequestSchema,
  qaListSessionsRequestSchema,
  qaMessageRoleSchema,
  qaMessageSchema,
  qaSessionSchema,
  qaStreamSnapshotSchema,
  qaTurnErrorSchema,
  qaTurnStatusSchema,
} from "./qa.js";
export type { Result } from "./result.js";
export {
  FORMULA_MAX_CHARS,
  KATEX_SAFE_OPTIONS,
  UNTRUSTED_LATEX_COMMANDS,
} from "./latex-policy.js";
export type {
  BudgetAccount,
  BudgetEnvelope,
  BudgetGate,
  BudgetLimitKind,
  BudgetRefusal,
  BudgetStatus,
  Reservation,
  ReserveRequest,
  UsageAmount,
  UsageReport,
} from "./budget.js";
export { budgetRefusalSchema, budgetStatusSchema } from "./budget.js";
export type {
  DocTerm,
  GlossaryAddResult,
  GlossaryDeleteRequest,
  GlossaryDeleteResponse,
  GlossaryEntry,
  TermDomain,
  TermExtractionQuote,
  TermsCancelExtractionRequest,
  TermsChangedPayload,
  TermsDocumentRequest,
  TermsExtractionConsentRequest,
  TermsRetryResponse,
  TermsState,
} from "./terms.js";
export {
  docTermSchema,
  glossaryAddResultSchema,
  glossaryDeleteRequestSchema,
  glossaryDeleteResponseSchema,
  glossaryEntrySchema,
  termExtractionQuoteSchema,
  termsStateSchema,
} from "./terms.js";
export type {
  FormulaCropRef,
  FormulaMark,
  StoredTranslationBlock,
  TranslationBlockChanged,
  TranslationBlockView,
  TranslationDisplay,
} from "./translation.js";
export {
  storedTranslationBlockSchema,
  translationBlockViewSchema,
  translationFailureKindSchema,
} from "./translation.js";
export type {
  AlignedWholePageBlock,
  BboxAlignKind,
  BboxAlignResult,
  NormalizedBBox,
  PageTextLayerExtract,
  RouteConfig,
  RoutePresetId,
  TextLayerGlyph,
  WholePageBlock,
  WholePageBlockKind,
  WholePageRecognition,
} from "./route.js";
export {
  FIRST_VERSION_DEFAULT_PRESET_ID,
  multimodalOnlyRouteConfig,
  routeConfigSchema,
  wholePageRecognitionSchema,
} from "./route.js";
export type {
  AiServiceBinding,
  AiServiceCapability,
  AiServiceStatus,
  ChatApiFormat,
  ProviderRegistryRecord,
} from "./provider-config.js";
export {
  chatApiFormatSchema,
  providerRegistryRecordSchema,
} from "./provider-config.js";
export type {
  FormulaCropDisplay,
  MdBlock,
  MdCapabilities,
  MdContext,
  MdDocument,
  MdDocumentWindow,
  MdEdit,
  MdFileEvent,
  MdFileEventChange,
  MdFileId,
  MdFileWriter,
  MdFormulaCrop,
  MdHeading,
  MdImageRef,
  MdInline,
  MdListItem,
  MdMathBlocked,
  MdSource,
  MdTableAlign,
  MdVaultId,
  MdWriteError,
  MdWriteErrorCode,
  MdWriteSignal,
  ResolvedLink,
  SourceSpan,
  WriteFileInput,
  WriteFileResult,
} from "./markdown.js";
export type {
  ApiFormat,
  ChatChunk,
  ChatPart,
  ChatRequest,
  ModelCapabilities,
  ModelPreset,
  OcrRequest,
  OcrResult,
  ProviderAuthorizer,
  ProviderDescriptor,
  ProviderFailure,
} from "./provider.js";
export { apiFormatSchema, modelCapabilitiesSchema } from "./provider.js";
export type {
  AnswerEgressConsentError,
  AnswerEgressConsentInput,
  EgressCheck,
  EgressCheckInput,
  EgressConsentBadge,
  EgressConsentCapability,
  EgressConsentRequired,
  EgressDecision,
  EgressDestination,
  EgressSendKind,
  SetEgressPromptEnabledInput,
  WithdrawEgressConsentError,
  WithdrawEgressConsentInput,
} from "./egress.js";
export { egressSendKindSchema } from "./egress.js";
export type {
  DefaultJevRoute,
  JevRoute,
  JevRouteSetting,
  SettingsEgressChannel,
  SettingsEgressCommands,
  SettingsEgressEventPayload,
} from "./ipc/settings.js";
export type {
  LibraryChannel,
  LibraryCommands,
  LibraryImportResult,
  LibraryRelocateRequest,
} from "./ipc/library.js";
export {
  getBibliographicRecords,
  importDroppedLibrary,
  importLibrary,
  libraryIpc,
  listLibrary,
  relocateLibrary,
} from "./ipc/library.js";
export type { NotesChannel, NotesCommands } from "./ipc/notes.js";
export {
  createNote,
  deleteNote,
  exportNotesMarkdown,
  getNotesByIds,
  listNotes,
  notesIpc,
  reanchorNotes,
  updateNote,
} from "./ipc/notes.js";
export type { QaChannel, QaCommands } from "./ipc/qa.js";
export {
  askQa,
  cancelQa,
  getQaSession,
  getQaSnapshot,
  listQaSessions,
  onQaAnswerDelta,
  qaIpc,
} from "./ipc/qa.js";
export type { MarkdownChannel, MarkdownCommands } from "./ipc/markdown.js";
export {
  closeMarkdown,
  getMarkdownCapabilities,
  listMarkdownRecent,
  markdownIpc,
  onMarkdownFileEvent,
  openMarkdownDropped,
  openMarkdownExternal,
  openMarkdownFile,
  readMarkdownFile,
  removeMarkdownRecent,
  revealMarkdownInFolder,
  revealRecentMarkdownInFolder,
} from "./ipc/markdown.js";
export type {
  ReadingAssetChannel,
  ReadingAssetCommands,
} from "./ipc/reading-asset.js";
export {
  bindReadingAsset,
  readingAssetIpc,
  revokeReadingAsset,
} from "./ipc/reading-asset.js";
export type {
  LibraryProgressChannel,
  LibraryProgressCommands,
} from "./ipc/library-progress.js";
export {
  getProgressPage,
  libraryProgressIpc,
  setProgressPage,
} from "./ipc/library-progress.js";
export type {
  IngestChannel,
  IngestCommands,
  IngestOpenDocumentRequest,
  IngestOpenDocumentResponse,
} from "./ipc/ingest.js";
export { ingestIpc, openDocument } from "./ipc/ingest.js";
export type { ReaderChannel, ReaderCommands } from "./ipc/reader.js";
export { readerIpc, setZoom } from "./ipc/reader.js";
export type { ShellChannel, ShellCommands } from "./ipc/shell.js";
export { reportViewMenu, shellIpc } from "./ipc/shell.js";
export type {
  SettingsParseChannel,
  SettingsParseCommands,
} from "./ipc/settings-parse.js";
export {
  getParseServiceStatus,
  saveParseService,
  settingsParseIpc,
} from "./ipc/settings-parse.js";
export type {
  DiagnosticsChannel,
  DiagnosticsCommands,
} from "./ipc/diagnostics.js";
export {
  clearDiagnosticLogs,
  diagnosticsIpc,
  exportDiagnosticPack,
  getDiagnosticState,
  revealDiagnosticLogs,
  setDiagnosticDebugMode,
} from "./ipc/diagnostics.js";
export type {
  ParsingCapabilityChannel,
  ParsingCapabilityCommands,
} from "./ipc/parsing.js";
export { getParseCapabilities, parsingIpc } from "./ipc/parsing.js";
export type {
  SettingsAiChannel,
  SettingsAiCommands,
} from "./ipc/settings-ai.js";
export {
  getAiServiceStatus,
  saveAiService,
  settingsAiIpc,
} from "./ipc/settings-ai.js";
export type {
  TranslationChannel,
  TranslationCommands,
  TranslationGetBlocksRequest,
  TranslationRetranslateBlockRequest,
  TranslationStartDocumentRequest,
  TranslationStartDocumentResponse,
} from "./ipc/translation.js";
export {
  cancelDocument,
  getBlocks,
  onBlockChanged,
  onProgress,
  retranslateBlock,
  startDocument,
  translationIpc,
} from "./ipc/translation.js";
export type {
  PdfExtractChannel,
  PdfExtractCommands,
  PdfExtractFailureCode,
  PdfExtractPageRequest,
  PdfExtractSubmitRequest,
  PdfExtractSubmitResponse,
  PdfExtractTextSpan,
} from "./ipc/pdf-extract.js";
export {
  onExtractPage,
  pdfExtractIpc,
  submitPageExtract,
} from "./ipc/pdf-extract.js";
export type { TermsChannel, TermsCommands } from "./ipc/terms.js";
export {
  addGlossaryEntry,
  answerExtractionConsent,
  cancelExtraction,
  deleteGlossaryEntry,
  getTerms,
  listGlossary,
  onTermsChanged,
  retryExtraction,
  termsIpc,
  updateGlossaryEntry,
} from "./ipc/terms.js";
export type {
  ParseServiceConfigured,
  ParseServiceStatus,
} from "./parse-service-status.js";
export type { ReaderSession, ReaderViewMode } from "./reader.js";
export { readerSessionSchema } from "./reader.js";
export type {
  LibraryEntry,
  LibraryEntryId,
  LibraryGetBibliographicRecordsRequest,
  LibrarySort,
  LibrarySortDir,
  LibrarySortField,
  LibrarySourceRecord,
  LibraryView,
} from "./library.js";
export { libraryGetBibliographicRecordsRequestSchema } from "./library.js";
export { healthResponseSchema, readHealthResponse } from "./worker/health.js";
export {
  matchesWorkerVersion,
  workerVersionText,
} from "./worker/worker-version.js";
export type { HealthResponse } from "./worker/health.js";
export {
  protocolHeaderSchema,
  readProtocolHeader,
} from "./worker/protocol-header.js";
export type { ProtocolHeader } from "./worker/protocol-header.js";
export { protocolSchemas } from "./worker/schemas.js";
export {
  readUnsupportedProtocol,
  unsupportedProtocolSchema,
} from "./worker/unsupported.js";
export type { UnsupportedProtocol } from "./worker/unsupported.js";
export {
  DIAG_EVENT_IDS,
  PIPELINE_RUN_FIELDS,
  readDiagEvent,
} from "./diag-events.js";
export type {
  DiagEvent,
  DiagEventId,
  DiagEventRejected,
  DiagLogger,
  PipelineRunFields,
} from "./diag-events.js";
