export function collectRefCatalog(descriptors: readonly object[]): {
  readonly usesRefs: boolean;
  readonly entries: readonly {
    readonly id: string;
    readonly alias: string;
    readonly node: object;
  }[];
  aliasFor(id: string): string | undefined;
};
