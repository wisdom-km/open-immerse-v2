export type IngestCancel = {
  readonly aborted: boolean;
};

export type IngestPortFailure = {
  readonly code:
    | "cancelled"
    | "rejected"
    | "not_found"
    | "provider_failed"
    | "budget_exhausted"
    | "consent_required"
    | "egress_refused"
    | "provider_not_configured";
  readonly retryable: boolean;
};

export type IngestResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: IngestPortFailure };

export type RegisteredDocument = {
  readonly documentId: string;
  readonly pageCount: number;
  readonly pipelineStarted: boolean;
};

export type DocumentRegistry = {
  read(documentId: string): IngestResult<RegisteredDocument | null>;
  register(input: {
    readonly documentId: string;
    readonly pageCount: number;
  }): IngestResult<RegisteredDocument>;
  markPipelineStarted(documentId: string): IngestResult<RegisteredDocument>;
};

export type IngestPageImage = {
  readonly page: number;
  readonly mimeType: "image/png" | "image/jpeg";
  readonly bytes: Uint8Array;
};

export type PageTextLayerExtract = {
  readonly page: number;
  readonly textLayer: "trusted" | "untrusted" | "none";
  readonly glyphs: readonly {
    readonly text: string;
    readonly bbox: {
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    };
  }[];
};

export type ExtractedPage = {
  readonly page: number;
  readonly image: IngestPageImage;
  readonly textLayer: PageTextLayerExtract;
};

export type PageExtractor = {
  extract(input: {
    readonly documentId: string;
    readonly page: number;
    readonly signal?: IngestCancel;
  }): Promise<IngestResult<ExtractedPage>>;
};

export type WholePageBlock = {
  readonly blockId: string;
  readonly kind:
    | "heading"
    | "paragraph"
    | "list_item"
    | "caption"
    | "footnote"
    | "quote"
    | "formula_inline"
    | "formula_display"
    | "table"
    | "figure"
    | "header"
    | "footer"
    | "page_number"
    | "other";
  readonly text: string | null;
  readonly latex: string | null;
  readonly bbox: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  } | null;
};

export type WholePageRecognition = {
  readonly page: number;
  readonly blocks: readonly WholePageBlock[];
};

export type WholePageRecognizer = {
  recognize(input: {
    readonly documentId: string;
    readonly pageImage: IngestPageImage;
    readonly textLayer: PageTextLayerExtract;
    readonly signal?: IngestCancel;
  }): Promise<IngestResult<WholePageRecognition>>;
};

export type AdoptedBlockView = {
  readonly blockId: string;
  readonly kind: WholePageBlock["kind"];
  readonly text: string | null;
  readonly latex: string | null;
};

export type AdoptedPageView = {
  readonly documentId: string;
  readonly page: number;
  readonly revisionId: string;
  readonly blocks: readonly AdoptedBlockView[];
};

export type PageAdopter = {
  readAdopted(
    documentId: string,
    page: number,
  ): IngestResult<AdoptedPageView | null>;
  listAdopted(documentId: string): IngestResult<readonly AdoptedPageView[]>;
  adoptRecognition(input: {
    readonly documentId: string;
    readonly recognition: WholePageRecognition;
    readonly textLayer: PageTextLayerExtract;
  }): IngestResult<AdoptedPageView>;
  adoptTextLayer(input: {
    readonly documentId: string;
    readonly textLayer: PageTextLayerExtract;
  }): IngestResult<AdoptedPageView>;
};

export type PageTranslationStatus = {
  readonly complete: boolean;
  readonly failed: boolean;
  readonly retryable: boolean;
};

export type TranslationScheduler = {
  status(input: {
    readonly documentId: string;
    readonly revisionId: string;
  }): IngestResult<PageTranslationStatus>;
  translatePage(input: {
    readonly documentId: string;
    readonly revisionId: string;
    readonly page: number;
    readonly blocks: readonly AdoptedBlockView[];
    readonly signal?: IngestCancel;
  }): Promise<IngestResult<PageTranslationStatus>>;
};

export type PageWorkFacts = {
  readonly page: number;
  readonly extracted: boolean;
  readonly textLayer: "trusted" | "untrusted" | "none" | null;
  readonly recognized: boolean;
  readonly adopted: boolean;
  readonly translationComplete: boolean;
  readonly recognitionFailed: boolean;
  readonly recognitionRetryable: boolean;
  readonly translationFailed: boolean;
  readonly translationRetryable: boolean;
};

export type PageFactsStore = {
  read(documentId: string, page: number): IngestResult<PageWorkFacts>;
  writeExtracted(
    documentId: string,
    extracted: ExtractedPage,
  ): IngestResult<void>;
  readExtracted(
    documentId: string,
    page: number,
  ): IngestResult<ExtractedPage | null>;
  clearExtracted(documentId: string, page: number): IngestResult<void>;
  writeRecognition(
    documentId: string,
    recognition: WholePageRecognition,
  ): IngestResult<void>;
  readRecognition(
    documentId: string,
    page: number,
  ): IngestResult<WholePageRecognition | null>;
  markRecognitionFailure(
    documentId: string,
    page: number,
    retryable: boolean,
  ): IngestResult<void>;
  markAdopted(documentId: string, page: number): IngestResult<void>;
  markTranslation(
    documentId: string,
    page: number,
    status: PageTranslationStatus,
  ): IngestResult<void>;
};

export type RouteReader = {
  current(): IngestResult<unknown>;
};

export type IngestEvents = {
  emit(event: {
    readonly documentId: string;
    readonly page: number;
    readonly step: string;
    readonly status: "started" | "succeeded" | "failed" | "skipped" | "stopped";
    readonly atMs: number;
  }): void;
};

export type PipelineDeps = {
  readonly registry: DocumentRegistry;
  readonly routes: RouteReader;
  readonly extractor: PageExtractor;
  readonly recognizer: WholePageRecognizer;
  readonly adopter: PageAdopter;
  readonly translator: TranslationScheduler;
  readonly facts: PageFactsStore;
  readonly egress: {
    check(input: {
      readonly vendorId: string;
      readonly capability: string;
      readonly host: string;
    }): Promise<"allow" | "ask" | "refused">;
  };
  readonly egressTargets: {
    readonly recognition: {
      readonly vendorId: string;
      readonly capability: string;
      readonly host: string;
    };
    readonly translation: {
      readonly vendorId: string;
      readonly capability: string;
      readonly host: string;
    };
  };
  readonly events: IngestEvents;
  readonly clock: { nowMs(): number };
};

export type StartPipeline = (input: {
  readonly documentId: string;
  readonly pageCount: number;
  readonly view: "original" | "compare" | "translation";
  readonly signal?: IngestCancel;
}) => Promise<unknown>;

export type ResumeIngest = (input: {
  readonly documentId: string;
  readonly view?: "original" | "compare" | "translation";
  readonly signal?: IngestCancel;
}) => Promise<unknown>;
