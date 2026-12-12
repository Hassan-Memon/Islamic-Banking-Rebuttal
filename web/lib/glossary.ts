/**
 * Glossary terms for the reader pages: the author's own definitions from the primer's اصطلاحات, shown
 * as a popover where a term first appears on a page (components/GlossaryTerms.tsx). Urdu pages only:
 * the definitions and the matching are Urdu.
 */
import { type BookExport, readableSections } from "./api";
import { digits, href } from "./i18n";
import { termPattern } from "./glossary-core";
import { strip } from "./text";

export type GlossTerm = { slug: string; term: string; pattern: string; def: string; href: string; source: string };

/** Headings inside the glossary that are not terms («لغوی معنی», «عقد کی اقسام», «وکالت اور اجرت»). */
const NOT_A_TERM = /معنی|اقسام|\sاور\s/;

export function glossaryTerms(books: BookExport[]): GlossTerm[] {
  return books.flatMap((book) =>
    readableSections(book)
      .filter((s) => s.template === "term" && s.blocks.length && !NOT_A_TERM.test(s.title_ur))
      .map((s) => ({
        slug: s.slug,
        term: s.title_ur.trim(),
        pattern: termPattern(s.title_ur),
        def: s.blocks.map((b) => strip(b.text_ur)).join(" "),
        href: `${href("ur", "/istilahat/")}#${s.slug}`,
        source: `${book.title_ur}${s.page_from ? `، صفحہ ${digits(s.page_from, "ur")}` : ""}`,
      })),
  ).sort((a, b) => b.term.length - a.term.length); // «بیع مرابحہ» before «بیع»
}
