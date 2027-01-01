import { BrowserWindow } from "electron";

import { payloadMatches } from "./ipc/payload-schema.js";
import { ipcRegistry, type IpcJsonSchema } from "./ipc/registry.generated.js";

export type ReadingEventTarget = {
  isDestroyed(): boolean;
  readonly webContents?: {
    isDestroyed?: () => boolean;
    isLoading?: () => boolean;
    isLoadingMainFrame?: () => boolean;
    send?: (channel: string, payload: unknown) => void;
  };
};

export type ReadingEvents = {
  readonly bind: (target: ReadingEventTarget) => void;
  readonly emitProgress: (payload: unknown) => void;
  readonly emitBlockChanged: (payload: unknown) => void;
  readonly emitEgressConsentRequired: (payload: unknown) => void;
  readonly release: () => void;
};

export type ReadingEventsOptions = {
  readonly listWindows?: () => readonly ReadingEventTarget[];
  readonly maxPending?: number;
};

type PendingEvent = {
  readonly channel: string;
  readonly payload: unknown;
  readonly coalesceKey?: string;
};

const defaultMaxPending = 32;

const progressChannel = "translation.onProgress";
const blockChangedChannel = "translation.onBlockChanged";
const egressConsentChannel = "settings.onEgressConsentRequired";

const progressPayloadSchema: IpcJsonSchema = {
  additionalProperties: false,
  properties: {
    documentId: { pattern: "^[0-9a-f]{64}$", type: "string" },
    done: { minimum: 0, type: "integer" },
    jobId: { type: "string" },
    step: {
      anyOf: [
        { const: "recognize", type: "string" },
        { const: "translate", type: "string" },
      ],
    },
    total: { minimum: 0, type: "integer" },
    unit: {
      anyOf: [
        { const: "pages", type: "string" },
        { const: "blocks", type: "string" },
      ],
    },
  },
  required: ["jobId", "documentId", "step", "done", "total", "unit"],
  type: "object",
};

const blockChangedPayloadSchema: IpcJsonSchema = {
  additionalProperties: false,
  properties: {
    documentId: { type: "string" },
    failureKind: {
      anyOf: [
        { const: "check_failed", type: "string" },
        { const: "network", type: "string" },
        { const: "model_error", type: "string" },
        { type: "null" },
      ],
    },
    revisionId: { type: "string" },
    sourceBlockId: { type: "string" },
    status: {
      anyOf: [
        { const: "success", type: "string" },
        { const: "failed", type: "string" },
        { const: "retranslating", type: "string" },
      ],
    },
    version: { minimum: 1, type: "integer" },
  },
  required: [
    "documentId",
    "revisionId",
    "sourceBlockId",
    "status",
    "version",
    "failureKind",
  ],
  type: "object",
};

const egressSendKindSchema: IpcJsonSchema = {
  anyOf: [
    { const: "region_crop_and_candidates", type: "string" },
    { const: "rendered_page_image", type: "string" },
    { const: "text_to_translate", type: "string" },
    { const: "qa_context", type: "string" },
    { const: "text_layer_only", type: "string" },
  ],
};

const egressConsentPayloadSchema: IpcJsonSchema = {
  additionalProperties: false,
  properties: {
    capabilities: {
      items: {
        additionalProperties: false,
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          sends: { items: egressSendKindSchema, type: "array" },
        },
        required: ["id", "name", "sends"],
        type: "object",
      },
      type: "array",
    },
    isAddition: { type: "boolean" },
    providerName: { type: "string" },
    requestId: { type: "string" },
    vendorId: { type: "string" },
  },
  required: [
    "requestId",
    "vendorId",
    "providerName",
    "capabilities",
    "isAddition",
  ],
  type: "object",
};

export function createReadingEvents(
  options: ReadingEventsOptions = {},
): ReadingEvents {
  const bound: ReadingEventTarget[] = [];
  const pending: PendingEvent[] = [];
  const state = { released: false, sending: false };
  const maxPending = options.maxPending ?? defaultMaxPending;
  const listWindows = options.listWindows ?? liveWindows;

  return {
    bind(target) {
      if (state.released || bound.includes(target)) {
        return;
      }
      bound.push(target);
    },
    emitProgress(payload) {
      const event = eventDescriptor(progressChannel, progressPayloadSchema);
      enqueueOrSend(
        event.channel,
        event.payload,
        payload,
        progressKey(payload),
      );
    },
    emitBlockChanged(payload) {
      const event = eventDescriptor(
        blockChangedChannel,
        blockChangedPayloadSchema,
      );
      enqueueOrSend(event.channel, event.payload, payload);
    },
    emitEgressConsentRequired(payload) {
      const event = eventDescriptor(
        egressConsentChannel,
        egressConsentPayloadSchema,
      );
      enqueueOrSend(event.channel, event.payload, payload);
    },
    release() {
      state.released = true;
      bound.length = 0;
      pending.length = 0;
    },
  };

  function enqueueOrSend(
    channel: string,
    schema: unknown,
    payload: unknown,
    coalesceKey?: string,
  ): void {
    if (state.released || !accepts(schema, payload)) {
      return;
    }
    const cloned = clonePayload(payload);
    if (cloned === undefined) {
      return;
    }
    if (state.sending) {
      enqueue(
        coalesceKey === undefined
          ? { channel, payload: cloned }
          : { channel, payload: cloned, coalesceKey },
      );
      return;
    }
    state.sending = true;
    try {
      broadcast(channel, cloned);
      drain();
    } finally {
      state.sending = false;
    }
  }

  function enqueue(event: PendingEvent): void {
    if (event.coalesceKey !== undefined) {
      const index = pending.findIndex(
        (item) => item.coalesceKey === event.coalesceKey,
      );
      if (index >= 0) {
        pending[index] = event;
        return;
      }
    }
    if (pending.length >= maxPending && !dropOldestProgress()) {
      return;
    }
    pending.push(event);
  }

  function dropOldestProgress(): boolean {
    const index = pending.findIndex((item) => item.coalesceKey !== undefined);
    if (index < 0) {
      return false;
    }
    pending.splice(index, 1);
    return true;
  }

  function drain(): void {
    while (pending.length > 0 && !state.released) {
      const next = pending.shift();
      if (next === undefined) {
        return;
      }
      broadcast(next.channel, next.payload);
    }
  }

  function broadcast(channel: string, payload: unknown): void {
    for (const target of targets()) {
      sendTo(target, channel, payload);
    }
  }

  function targets(): readonly ReadingEventTarget[] {
    if (bound.length > 0) {
      return bound;
    }
    try {
      return listWindows();
    } catch {
      return [];
    }
  }
}

function eventDescriptor(
  channel: string,
  fallback: IpcJsonSchema,
): { readonly channel: string; readonly payload: IpcJsonSchema } {
  for (const entry of ipcRegistry) {
    if (entry.kind === "event" && entry.channel === channel) {
      return entry;
    }
  }
  return { channel, payload: fallback };
}

function liveWindows(): readonly ReadingEventTarget[] {
  try {
    return BrowserWindow.getAllWindows();
  } catch {
    return [];
  }
}

function sendTo(
  target: ReadingEventTarget,
  channel: string,
  payload: unknown,
): void {
  if (!windowReady(target)) {
    return;
  }
  const contents = target.webContents;
  const send = contents?.send;
  if (contents === undefined || typeof send !== "function") {
    return;
  }
  try {
    send.call(contents, channel, payload);
  } catch {
    return;
  }
}

function windowReady(target: ReadingEventTarget): boolean {
  if (callFlag(() => target.isDestroyed())) {
    return false;
  }
  const contents = target.webContents;
  if (contents === undefined || typeof contents.send !== "function") {
    return false;
  }
  return (
    !callFlag(() => contents.isDestroyed?.() === true) &&
    !callFlag(() => contents.isLoading?.() === true) &&
    !callFlag(() => contents.isLoadingMainFrame?.() === true)
  );
}

function callFlag(check: () => boolean): boolean {
  try {
    return check();
  } catch {
    return true;
  }
}

function accepts(schema: unknown, payload: unknown): boolean {
  return (
    payloadMatches(schema as IpcJsonSchema, payload) &&
    boundsHold(schema, payload)
  );
}

function boundsHold(schema: unknown, payload: unknown): boolean {
  if (!isRecord(schema)) {
    return true;
  }
  if (Array.isArray(schema.anyOf)) {
    return schema.anyOf.some((item) => boundsHold(item, payload));
  }
  if (schema.type === "integer" || schema.type === "number") {
    return numberBounds(schema, payload);
  }
  if (schema.type === "object" && isRecord(payload)) {
    return objectBounds(schema, payload);
  }
  if (schema.type === "array" && Array.isArray(payload)) {
    return payload.every((item) => boundsHold(schema.items, item));
  }
  return true;
}

function objectBounds(
  schema: Record<string, unknown>,
  payload: Record<string, unknown>,
): boolean {
  if (!isRecord(schema.properties)) {
    return true;
  }
  for (const key of Object.keys(schema.properties)) {
    if (
      Object.hasOwn(payload, key) &&
      !boundsHold(schema.properties[key], payload[key])
    ) {
      return false;
    }
  }
  return true;
}

function numberBounds(
  schema: Record<string, unknown>,
  payload: unknown,
): boolean {
  if (typeof payload !== "number") {
    return false;
  }
  if (typeof schema.minimum === "number" && payload < schema.minimum) {
    return false;
  }
  return typeof schema.maximum !== "number" || payload <= schema.maximum;
}

function progressKey(payload: unknown): string | undefined {
  if (!isRecord(payload) || typeof payload.jobId !== "string") {
    return undefined;
  }
  return `progress:${payload.jobId}`;
}

function clonePayload(payload: unknown): unknown {
  try {
    return structuredClone(payload);
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
