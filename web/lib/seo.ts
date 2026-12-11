/**
 * Search and share metadata shared by every page: Open Graph basics and the schema.org entities.
 *
 * The same entity (the site, an author, a book) gets the same @id on every page and in every language,
 * so search engines and AI answer engines read the Urdu, English and Arabic pages as one work by one
 * author, not three unrelated ones.
 */

import type { Metadata } from "next";
import { bookSubtitle, bookTitle, personName, type BookSummary, type Person } from "./api";
import { href, LANGS, META, t, type Lang } from "./i18n";
import { SITE } from "./site";

export const abs = (path: string) => `${SITE.url}${path}`;

type OpenGraph = NonNullable<Metadata["openGraph"]>;

/**
 * A page's Open Graph block. Next replaces the layout's openGraph object instead of merging it,
 * so every page that sets its own must repeat the site-wide fields (url, locale, site name).
 */
export function openGraph(lang: Lang, path: string, own: OpenGraph): OpenGraph {
  return {
    siteName: t(lang).siteName,
    locale: META[lang].ogLocale,
    alternateLocale: LANGS.filter((l) => l !== lang).map((l) => META[l].ogLocale),
    url: href(lang, path),
    ...own,
  } as OpenGraph;
}

export const websiteId = () => abs("/#website");

/** The site, once per language page; the search box URL must be absolute. */
export function websiteLd(lang: Lang) {
  return {
    "@type": "WebSite",
    "@id": websiteId(),
    url: abs(href(lang)),
    name: t(lang).siteName,
    alternateName: LANGS.filter((l) => l !== lang).map((l) => t(l).siteName),
    description: t(lang).tagline,
    inLanguage: lang,
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${abs(href(lang, "/search/"))}?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

/** An author: one @id across languages, the other languages' names as alternateName. */
export function personLd(p: Person, lang: Lang) {
  // Formal names with honorifics in each language, then the plain names people search for and cite.
  const names = [...LANGS.map((l) => personName(p, l)), p.name_en, p.name_ur].filter(Boolean);
  const name = personName(p, lang);
  return {
    "@type": "Person",
    "@id": abs(`/#person-${p.slug}`),
    name,
    alternateName: [...new Set(names.filter((n) => n !== name))],
  };
}

export const bookId = (book: BookSummary, lang: Lang) => `${abs(href(lang, `/books/${book.slug}/`))}#book`;

/** A reference to a book from its chapters and parts. */
export function bookRef(book: BookSummary, lang: Lang) {
  return {
    "@type": "Book",
    "@id": bookId(book, lang),
    name: bookTitle(book, lang),
    url: abs(href(lang, `/books/${book.slug}/`)),
    ...(book.author ? { author: personLd(book.author, lang) } : {}),
  };
}

/** A book's own page: the full entity, linked to the same book in the other languages. */
export function bookLd(book: BookSummary, lang: Lang, description: string, image: string) {
  const path = `/books/${book.slug}/`;
  const other = (l: Lang) => ({ "@type": "Book", "@id": bookId(book, l), name: bookTitle(book, l), inLanguage: l, url: abs(href(l, path)) });
  return {
    ...bookRef(book, lang),
    alternateName: LANGS.filter((l) => l !== lang && book.languages.includes(l)).map((l) => bookTitle(book, l)),
    alternativeHeadline: bookSubtitle(book, lang) && bookSubtitle(book, lang) !== description ? bookSubtitle(book, lang) : undefined,
    description,
    image: abs(image),
    inLanguage: lang,
    isPartOf: { "@id": websiteId() },
    ...(lang === "ur"
      ? { workTranslation: book.languages.filter((l) => l !== "ur").map(other) }
      : { translationOfWork: other("ur") }),
  };
}
