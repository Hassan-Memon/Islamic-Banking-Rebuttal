/**
 * Where a quoted passage (role "source") comes from. The transcription marks every indented
 * quotation the same way, but the books quote many works: «غیر سودی بینکاری» under review, and also
 * fiqh books (شامی، ہدایہ، شرح عقود…), fatawa, other authors' books. Only a passage whose own
 * reference names «غیر سودی بینکاری» is labelled as quoted from it; the rest read as quotations
 * cited as evidence, and their reference line names the work.
 *
 *  - reviewed: the reference begins with «غیر سودی بینکاری» (not the جامعۃ الرشید book of the same name,
 *    and not «X، بحوالہ غیر سودی بینکاری», which quotes X);
 *  - discussed: the جامعۃ الرشید book of the same name, also under discussion in چار مسائل (plain اقتباس,
 *    shown as a quotation under discussion, not as evidence);
 *  - other:    the reference names another work;
 *  - unknown:  no reference on the passage or the rest of its quotation (shown as a plain اقتباس).
 * «حوالہ بالا» / «ایضاً» take the origin of the quotation before them.
 *
 * A quotation split over several paragraphs carries its reference once, on the last paragraph,
 * so each paragraph takes the first reference at or after it in its run of quoted blocks.
 * A passage without any reference is attributed to «غیر سودی بینکاری» only when the author's
 * sentence introducing it names that book.
 */

import type { Block } from "./api";
import type { Lang } from "./i18n";

export type QuoteOrigin = "reviewed" | "discussed" | "other" | "unknown";

/** Title of the reviewed book, for books that quote it without being a review of it (چار مسائل). */
export const REVIEWED_TITLE: Record<Lang, string> = {
  ur: "غیر سودی بینکاری",
  en: "Non-Interest Banking",
  ar: "المصرفية غير الربوية",
};

const REVIEWED_REF = /^[\s(«'"“‘]*(?:ملخصاً?\s*من\s*)?غیر\s*سودی\s*بینکار/;
const SAME_AS_ABOVE = /^[\s(]*(?:حوالہ\s*بالا|ایضاً?)/;
const SAME_NAME_OTHER_BOOK = /الرشید/;
const NAMES_REVIEWED = /غیر\s*سودی\s*بینکاری/;
const TRAILING_REF = /\(([^()]{3,200})\)\s*[۔.]?\s*$/;
const NOT_A_REF = /لکھتے|فرماتے|فرمایا|کہتے/;

/** Without tags and bold marks, in Urdu letter forms (references are typed both ways: غير / غیر). */
const plain = (s: string) =>
  s.replace(/<[^>]+>/g, "").replace(/\*\*/g, "").replace(/[يى]/g, "ی").replace(/ك/g, "ک").trim();

/** The reference of a quoted block: its reference line, or a reference closing its text. */
export function refOf(b: Pick<Block, "cite_ref" | "text_ur">): string {
  if (b.cite_ref.trim()) return plain(b.cite_ref);
  const m = TRAILING_REF.exec(plain(b.text_ur));
  // "(بدائع الصنائع ۵/۲۰۷)" is a reference; "(۱)", "(Monthly Average Balance)", "(آگے لکھتے ہیں)" are not.
  return m && /[\u0600-\u06FF]{3}/.test(m[1]) && !NOT_A_REF.test(m[1]) ? m[1] : "";
}

export function originOfRef(ref: string, previous: QuoteOrigin = "unknown"): QuoteOrigin {
  if (!ref) return "unknown";
  if (SAME_AS_ABOVE.test(ref)) return previous;
  if (REVIEWED_REF.test(ref)) return SAME_NAME_OTHER_BOOK.test(ref) ? "discussed" : "reviewed";
  return "other";
}

/** Origin of each quoted block of a section, by block id (blocks in reading order). */
export function quoteOrigins(blocks: Block[]): Map<number, QuoteOrigin> {
  const out = new Map<number, QuoteOrigin>();
  let intro = "";
  let last: QuoteOrigin = "unknown";
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.role !== "source") {
      if (b.role !== "arabic") intro = b.text_ur;
      continue;
    }
    let origin: QuoteOrigin = "unknown";
    for (let j = i; j < blocks.length && blocks[j].role === "source"; j++) {
      const ref = refOf(blocks[j]);
      if (ref) { origin = originOfRef(ref, last); break; }
    }
    if (origin === "unknown" && NAMES_REVIEWED.test(plain(intro).slice(-160))) origin = "reviewed";
    out.set(b.id, origin);
    if (origin !== "unknown") last = origin;
  }
  return out;
}
