export function bracesBalanced(tex: string): boolean {
  let depth = 0;
  for (let index = 0; index < tex.length; index += 1) {
    if (tex[index] === "\\") {
      index += 1;
      continue;
    }
    if (tex[index] === "{") {
      depth += 1;
      continue;
    }
    if (tex[index] === "}") {
      depth -= 1;
      if (depth < 0) {
        return false;
      }
    }
  }
  return depth === 0;
}
