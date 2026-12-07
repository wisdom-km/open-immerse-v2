if (typeof document !== "undefined") {
  Object.defineProperty(document, "compatMode", {
    configurable: true,
    get: () => "CSS1Compat",
  });
}
