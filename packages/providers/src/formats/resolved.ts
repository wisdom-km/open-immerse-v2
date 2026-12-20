export type ResolvedPart =
  | Readonly<{ type: "text"; text: string }>
  | Readonly<{
      type: "image";
      mediaType: "image/png" | "image/jpeg";
      base64: string;
    }>;

export type ResolvedMessage = Readonly<{
  role: "system" | "user" | "assistant";
  parts: readonly ResolvedPart[];
}>;

export type ResolvedChat = Readonly<{
  modelId: string;
  messages: readonly ResolvedMessage[];
  maxOutputTokens: number;
  stream: boolean;
}>;
