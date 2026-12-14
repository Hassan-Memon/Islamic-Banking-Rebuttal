/**
 * Short links for the main book's numbered وجوہ: /ur/m/5/ opens «(۵) سیکورٹی ڈیپازٹ …». For a
 * WhatsApp message or a printed notice. The number is the author's own «(k)», so the link stays
 * right when the outline is rebuilt and the section slugs move: each build points it anew.
 */
import type { BookExport } from "./api";
import { numberedIssues } from "./toc-core";

export const SHORT_BOOK = "ghair-soodi-bankari-munsifana-jaiza-2";

/** slug → k for the book's «(k)» chapters; empty for any other book. */
export function shortNumbers(book: BookExport): Map<string, number> {
  if (book.slug !== SHORT_BOOK) return new Map();
  return numberedIssues(book.sections.filter((s) => !s.parent_slug).map((s) => ({ slug: s.slug, title: s.title_ur })));
}

export const shortPath = (k: number) => `/m/${k}/`;
