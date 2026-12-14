/**
 * Build-time data access. The site is a static export: every page is rendered once at build
 * from the Django API, so readers never wake the backend. One request per book (/export).
 */

import type { Lang } from "./i18n";
import { urduForms } from "./normalize";

const API_URL = (process.env.IBR_API_URL ?? "http://127.0.0.1:8010/api").replace(/\/$/, "");

export type Person = {
  slug: string; name_ur: string; name_en: string; full_name_ur: string; display_en: string; display_ar: string;
};

export type BookFile = { lang: Lang; kind: "pdf" | "docx"; url: string; size_bytes: number };

export type BookSummary = {
  slug: string;
  title_ur: string;
  title_en: string;
  title_ar: string;
  subtitle_ur: string;
  subtitle_en: string;
  subtitle_ar: string;
  description_ur: string;
  cover_url: string;
  pdf_url: string;
  author: Person | null;
  reviews_work_title_ur: string | null;
  reviews_work_title_en: string | null;
  reviews_work_title_ar: string | null;
  reading_mode: ReadingMode;
  languages: Lang[];
  files: BookFile[];
};

export type BlockRole = "source" | "review" | "arabic" | "citation" | "heading" | "note" | "endorsement";

export type Translation = { lang: string; text: string; cite: string; status: "machine" | "reviewed" | "approved"; stale: boolean };

export type Block = {
  id: number;
  role: BlockRole;
  text_ur: string;
  cite_ref: string;
  page_from: number | null;
  page_to: number | null;
  speaker: Person | null;
  work_title_ur: string | null;
  translations: Translation[];
};

export type ReadingMode = "review" | "primer" | "dossier";

/** Layout hint from the book's own heading (backend: library/templates_tagging.py). Never content. */
export type SectionTemplate =
  | "" | "glossary" | "term" | "reason" | "evidence" | "hurmat" | "violation"
  | "objection" | "answer" | "law" | "ruling" | "comment" | "endorsement" | "contract" | "scenario";

export type SectionKind = "front" | "toc" | "chapter" | "issue" | "appendix";

export type Section = {
  slug: string;
  title_ur: string;
  question_ur: string;
  kind: SectionKind;
  template: SectionTemplate;
  order: number;
  parent_slug: string | null;
  page_from: number | null;
  page_to: number | null;
  title_translations: Record<string, string>;
  blocks: Block[];
};

export type BookExport = BookSummary & { sections: Section[] };

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { cache: "force-cache" });
  if (!res.ok) throw new Error(`API ${path} → ${res.status}`);
  return res.json() as Promise<T>;
}

const bookCache = new Map<string, Promise<BookExport>>();

export function getBooks(): Promise<BookSummary[]> {
  return get<BookSummary[]>("/books");
}

export function getBook(slug: string): Promise<BookExport> {
  if (!bookCache.has(slug)) bookCache.set(slug, get<BookExport>(`/books/${slug}/export`).then(inUrduForms));
  return bookCache.get(slug)!;
}

/** Urdu text and titles in Urdu letter forms for display (lib/normalize.ts urduForms); Arabic blocks untouched. */
function inUrduForms(book: BookExport): BookExport {
  for (const s of book.sections) {
    s.title_ur = urduForms(s.title_ur);
    s.question_ur = urduForms(s.question_ur);
    for (const b of s.blocks) {
      if (b.role === "arabic") continue;
      b.text_ur = urduForms(b.text_ur);
      b.cite_ref = urduForms(b.cite_ref);
    }
  }
  return book;
}

/**
 * Sections a reader can open as a page. The printed table of contents is replaced by the live
 * outline, and front matter (cover, imprint, bookshop addresses) is not shown on the site.
 */
export function readableSections(book: BookExport): Section[] {
  return book.sections.filter((s) => s.kind !== "toc" && s.kind !== "front");
}

/** A section under a chapter; `depth` 2 sits under another child (shown indented). */
export type OutlineChild = Section & { depth: 1 | 2 };
export type OutlineNode = Section & { children: OutlineChild[] };

/**
 * Chapters with every section under them in reading order. A deeper section (a heading under a
 * مسئلہ's own heading) joins its chapter at depth 2, so nothing nested more than once disappears.
 */
export function outline(book: BookExport): OutlineNode[] {
  const roots: OutlineNode[] = [];
  const home = new Map<string, { root: OutlineNode; depth: number }>();
  for (const s of readableSections(book)) {
    const up = s.parent_slug ? home.get(s.parent_slug) : undefined;
    if (up) {
      const depth = up.depth + 1;
      up.root.children.push({ ...s, depth: depth >= 2 ? 2 : 1 });
      home.set(s.slug, { root: up.root, depth });
    } else {
      const node: OutlineNode = { ...s, children: [] };
      roots.push(node);
      home.set(s.slug, { root: node, depth: 0 });
    }
  }
  return roots;
}

/** The chapter a section is read under (itself when it is one). */
export function chapterOf(book: BookExport, slug: string): string | undefined {
  return outline(book).find((n) => n.slug === slug || n.children.some((c) => c.slug === slug))?.slug;
}

export function neighbours(book: BookExport, slug: string) {
  const list = readableSections(book);
  const i = list.findIndex((s) => s.slug === slug);
  return { prev: i > 0 ? list[i - 1] : null, next: i >= 0 && i < list.length - 1 ? list[i + 1] : null };
}

export function stats(books: BookExport[]) {
  const sections = books.flatMap((b) => readableSections(b));
  const blocks = sections.flatMap((s) => s.blocks);
  return {
    books: books.length,
    issues: sections.filter((s) => s.kind === "issue").length,
    arabic: blocks.filter((b) => b.role === "arabic").length,
    references: blocks.filter((b) => b.cite_ref).length,
  };
}

/** Urdu digits for page numbers and counts. */
export function urduDigits(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

// ── Language-aware content ────────────────────────────────────────────

/** All books with their content, for the languages a book is available in. */
export async function getBooksIn(lang: Lang): Promise<BookExport[]> {
  const summaries = (await getBooks()).filter((b) => b.languages.includes(lang));
  return Promise.all(summaries.map((b) => getBook(b.slug)));
}

const pick = (ur: string, en: string | null | undefined, ar: string | null | undefined, lang: Lang) =>
  (lang === "en" ? en : lang === "ar" ? ar : ur) || ur;

export const bookTitle = (b: BookSummary, lang: Lang) => pick(b.title_ur, b.title_en, b.title_ar, lang);
export const bookSubtitle = (b: BookSummary, lang: Lang) =>
  lang === "ur" ? b.subtitle_ur : (lang === "en" ? b.subtitle_en : b.subtitle_ar) || "";
export const reviewedTitle = (b: BookSummary, lang: Lang) =>
  b.reviews_work_title_ur ? pick(b.reviews_work_title_ur, b.reviews_work_title_en, b.reviews_work_title_ar, lang) : null;
export const personName = (p: Person | null, lang: Lang) =>
  p ? pick(p.full_name_ur, p.display_en, p.display_ar, lang) : "";

/** Titles the importer generates itself (backend/library/structure.py), so no translation file has them. */
const GENERATED_TITLES: Record<string, Partial<Record<Lang, string>>> = {
  "ابتدائیہ": { en: "Introduction", ar: "تمهيد" },
};

export const sectionTitle = (s: Section, lang: Lang) =>
  lang === "ur" ? s.title_ur : s.title_translations[lang] || GENERATED_TITLES[s.title_ur]?.[lang] || s.title_ur;

/** The translation of a block in a language, if there is one. */
export const translationOf = (b: Block, lang: Lang) => b.translations.find((t) => t.lang === lang);

/** True when a language page can show this section (every non-Arabic block, or the title, is translated). */
export function sectionHasLang(s: Section, lang: Lang): boolean {
  if (lang === "ur") return true;
  return Boolean(s.title_translations[lang]) || s.blocks.some((b) => translationOf(b, lang));
}
