/** Matching glossary terms in Urdu text; no imports, so the unit tests run it as is. */

/**
 * The term as a pattern over Urdu text: a zer (ِ) may or may not be written, a final ہ may be ۂ
 * (اجارۂ بنوکیہ), and the match may not sit inside a longer word.
 */
export function termPattern(term: string): string {
  const letters = term.replace(/\u0650/g, "").trim().split(/\s+/).map((w) =>
    [...w].map((c, i) => (i === w.length - 1 && c === "ہ" ? "[ہۂ]" : c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("\u0650?"));
  return `(?<![\\u0600-\\u06FF])${letters.join("\u0650?\\s+")}\u0650?(?![\\u0600-\\u06FF])`;
}
