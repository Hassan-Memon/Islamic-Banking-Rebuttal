/** Plain text from stored markup (for meta descriptions, excerpts). */
export function strip(text: string): string {
  return text.replace(/<\/?ar>|<!--.*?-->|\*\*/g, "").replace(/\s+/g, " ").trim();
}

/**
 * A long Arabic quotation: over 220 characters, most of them inside <ar>…</ar> (or the whole text
 * when `arabic`). These can be cut to three lines when the reader asks (html[data-arabic="short"]).
 */
export function isLongArabic(text: string, arabic = false): boolean {
  const plainText = text.replace(/<\/?ar>/g, "");
  if (plainText.length < 220) return false;
  if (arabic) return true;
  const inAr = [...text.matchAll(/<ar>([\s\S]*?)<\/ar>/g)].reduce((n, m) => n + m[1].length, 0);
  return inAr / plainText.length > 0.6;
}
