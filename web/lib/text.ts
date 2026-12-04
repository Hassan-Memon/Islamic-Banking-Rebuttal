/** Plain text from stored markup (for meta descriptions, excerpts). */
export function strip(text: string): string {
  return text.replace(/<\/?ar>|<!--.*?-->|\*\*/g, "").replace(/\s+/g, " ").trim();
}
