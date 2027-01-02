export async function copyReaderText(text: string): Promise<void> {
  if (text === "") {
    return;
  }
  await navigator.clipboard.writeText(text);
}
