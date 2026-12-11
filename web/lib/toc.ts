import { type BookExport, readableSections, sectionHasLang, sectionTitle } from "./api";
import type { Lang } from "./i18n";
import { chapterTree, dossierTree, type TocItem, type TocSection } from "./toc-core";
import { pathSteps } from "./units";

/**
 * The side index of a book, from the same data as the pages (never by scanning the DOM).
 * Dossier books: contracts → امور → their sections. Others: chapters → their sections, with a
 * primer's stages as group rows. `only` limits it to some sections (a part read on its own).
 */
export function bookToc(book: BookExport, lang: Lang, only?: string[]): TocItem[] {
  const keep = only ? new Set(only) : null;
  const list: TocSection[] = readableSections(book)
    .filter((s) => sectionHasLang(s, lang) && (!keep || keep.has(s.slug)))
    .map((s) => ({ slug: s.slug, label: sectionTitle(s, lang), kind: s.kind, template: s.template, parent_slug: s.parent_slug }));
  if (book.reading_mode === "dossier") return dossierTree(list);
  const stages = book.reading_mode === "primer" ? new Set(pathSteps(book).map((st) => st.step.slug)) : undefined;
  // A stage of one chapter only would be a group heading over itself: leave it an entry.
  const groups = stages && new Set([...stages].filter((slug) => list.some((s) => s.parent_slug === slug)));
  return chapterTree(list, groups);
}
