export type TextLayerPage = Readonly<{
  page: number;
  blockId: string;
  sourceBlockId: string;
  text: string;
}>;

export type TextLayerDocument = Readonly<{
  documentId: string;
  pages: readonly TextLayerPage[];
}>;

export interface TextLayerSource {
  read(documentId: string): Promise<TextLayerDocument | undefined>;
}
