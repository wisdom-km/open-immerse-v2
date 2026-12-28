export function blocksMissing(code: string): boolean {
  return code === "not_found";
}

export function readFailedCode(code: string): boolean {
  return !blocksMissing(code);
}
