import type {
  PipelineDeps,
  ResumeIngest,
  StartPipeline,
} from "./ingest-local-types.js";

export type IngestUseCases = {
  readonly createStartPipeline: (deps: PipelineDeps) => StartPipeline;
  readonly createResumeIngest: (deps: PipelineDeps) => ResumeIngest;
};

const loaded: { current: Promise<IngestUseCases> | null } = { current: null };

/**
 * ingest 的 `index.ts` 会再导出 domain。装配根按 docs/arch/05-01 只走 application。
 * 包导出目前只有 `open-document` 与 `ipc`，因此从已导出的 open-document 解析同目录用例。
 */
export function loadIngestUseCases(): Promise<IngestUseCases> {
  if (loaded.current === null) {
    loaded.current = readUseCases();
  }
  return loaded.current;
}

async function readUseCases(): Promise<IngestUseCases> {
  const start = await importSibling("start-pipeline");
  const resume = await importSibling("resume-ingest");
  if (
    !isFactory(start, "createStartPipeline") ||
    !isFactory(resume, "createResumeIngest")
  ) {
    throw new Error("ingest use cases missing");
  }
  return {
    createStartPipeline: start.createStartPipeline as (
      deps: PipelineDeps,
    ) => StartPipeline,
    createResumeIngest: resume.createResumeIngest as (
      deps: PipelineDeps,
    ) => ResumeIngest,
  };
}

async function importSibling(name: string): Promise<Record<string, unknown>> {
  const resolved = resolveOpenDocument();
  const directory = resolved.slice(0, resolved.lastIndexOf("/") + 1);
  const errors: unknown[] = [];
  for (const extension of [".js", ".ts"]) {
    try {
      return (await import(`${directory}${name}${extension}`)) as Record<
        string,
        unknown
      >;
    } catch (error) {
      errors.push(error);
    }
  }
  throw errors[0] instanceof Error
    ? errors[0]
    : new Error("ingest use case import failed");
}

function resolveOpenDocument(): string {
  const meta = import.meta as ImportMeta & {
    resolve?: (specifier: string) => string;
  };
  if (typeof meta.resolve !== "function") {
    throw new Error("import.meta.resolve unavailable");
  }
  return meta.resolve("@oi/feature-ingest/open-document");
}

function isFactory(
  value: Record<string, unknown>,
  name: string,
): value is Record<string, unknown> {
  return typeof value[name] === "function";
}
