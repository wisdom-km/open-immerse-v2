const DIGIT = /^[0-9]$/;

export function isDigit(char: string): boolean {
  return DIGIT.test(char);
}

export function isDecimalPointAt(text: string, index: number): boolean {
  if (text.charAt(index) !== ".") {
    return false;
  }
  return isDigit(text.charAt(index - 1)) && isDigit(text.charAt(index + 1));
}

export function numberStartAt(text: string, index: number): number {
  if (index < 0 || index >= text.length) {
    return index;
  }
  let cursor = index;
  if (text.charAt(cursor) === "." && isDigit(text.charAt(cursor + 1))) {
    cursor -= 1;
  }
  if (!isDigit(text.charAt(cursor)) && !isDecimalPointAt(text, cursor)) {
    return index;
  }
  while (cursor > 0 && isDigit(text.charAt(cursor - 1))) {
    cursor -= 1;
  }
  if (
    cursor > 1 &&
    text.charAt(cursor - 1) === "." &&
    isDigit(text.charAt(cursor - 2))
  ) {
    cursor -= 2;
    while (cursor > 0 && isDigit(text.charAt(cursor - 1))) {
      cursor -= 1;
    }
  }
  return cursor;
}

export function numberEndAt(text: string, index: number): number {
  if (index < 0 || index >= text.length) {
    return index;
  }
  let cursor = index;
  if (text.charAt(cursor) === "." && isDigit(text.charAt(cursor + 1))) {
    cursor += 1;
  }
  if (!isDigit(text.charAt(cursor))) {
    return index;
  }
  while (cursor + 1 < text.length && isDigit(text.charAt(cursor + 1))) {
    cursor += 1;
  }
  if (text.charAt(cursor + 1) === "." && isDigit(text.charAt(cursor + 2))) {
    cursor += 2;
    while (cursor + 1 < text.length && isDigit(text.charAt(cursor + 1))) {
      cursor += 1;
    }
  }
  return cursor + 1;
}

export function startsInsideNumber(text: string, start: number): boolean {
  if (start <= 0 || start >= text.length) {
    return false;
  }
  if (isDigit(text.charAt(start)) && isDigit(text.charAt(start - 1))) {
    return true;
  }
  if (isDigit(text.charAt(start)) && text.charAt(start - 1) === ".") {
    return isDigit(text.charAt(start - 2));
  }
  return isDecimalPointAt(text, start);
}

export function endsInsideNumber(text: string, end: number): boolean {
  if (end <= 0 || end >= text.length) {
    return false;
  }
  const last = end - 1;
  if (isDigit(text.charAt(last)) && isDigit(text.charAt(end))) {
    return true;
  }
  if (isDigit(text.charAt(last)) && text.charAt(end) === ".") {
    return isDigit(text.charAt(end + 1));
  }
  return isDecimalPointAt(text, last);
}

export function snapStartToNumber(text: string, start: number): number {
  if (!startsInsideNumber(text, start) && !isDecimalPointAt(text, start)) {
    if (text.charAt(start) === "." && isDigit(text.charAt(start + 1))) {
      return numberStartAt(text, start);
    }
    return start;
  }
  return numberStartAt(text, start);
}

export function snapEndToNumber(text: string, end: number): number {
  if (end <= 0) {
    return end;
  }
  const last = end - 1;
  if (
    !endsInsideNumber(text, end) &&
    !isDecimalPointAt(text, last) &&
    !(text.charAt(last) === "." && isDigit(text.charAt(end)))
  ) {
    return end;
  }
  return numberEndAt(text, last);
}
