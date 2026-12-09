import Link from "next/link";
import { type BookExport, outline, sectionTitle } from "@/lib/api";
import { digits, href, t, type Lang } from "@/lib/i18n";

/**
 * The book's contents (فہرستِ مضامین). On reader pages only the current chapter's sections are
 * rendered (expanded and highlighted); other chapters show their count and open on their own page.
 * This keeps a 190-section book from repeating its whole outline in every page's HTML and payload.
 * `rootsOnly` lists chapters alone (book pages that already show a path or checklist).
 * `only` limits it to some sections (a book read one part at a time: that part's contents alone).
 */
export function BookOutline({ book, lang, current, rootsOnly = false, only, title }: {
  book: BookExport; lang: Lang; current?: string; rootsOnly?: boolean; only?: string[]; title?: string;
}) {
  const d = t(lang);
  const keep = only ? new Set(only) : null;
  const tree = keep
    ? outline(book).filter((n) => keep.has(n.slug)).map((n) => ({ ...n, children: n.children.filter((c) => keep.has(c.slug)) }))
    : outline(book);
  const currentParent = book.sections.find((s) => s.slug === current)?.parent_slug;
  const link = (slug: string) => href(lang, `/books/${book.slug}/${slug}/`);
  return (
    <nav aria-label={d.contents} className="text-[0.95rem]" data-outline="">
      <p className="mb-2 font-bold text-accent">{title ?? d.contents}</p>
      <ol className="space-y-1 border-s border-rule ps-3">
        {tree.map((node) => {
          const open = !current || node.slug === current || node.slug === currentParent;
          return (
            <li key={node.slug}>
              <Link
                prefetch={false}
                href={link(node.slug)}
                data-slug={node.slug}
                aria-current={node.slug === current ? "page" : undefined}
                className={`block leading-8 hover:text-accent ${node.slug === current ? "font-bold text-accent" : node.kind === "front" ? "text-muted" : ""}`}
              >
                {sectionTitle(node, lang)}
              </Link>
              {node.children.length > 0 && (rootsOnly || (current && !open)) && (
                <span className="block text-xs text-muted">{d.issuesOpen(digits(node.children.length, lang))}</span>
              )}
              {node.children.length > 0 && !rootsOnly && (!current || open) && (
                <details open={open} className="group">
                  <summary className="cursor-pointer list-none text-xs text-muted">
                    <span className="group-open:hidden">＋ {d.issuesOpen(digits(node.children.length, lang))}</span>
                    <span className="hidden group-open:inline">－</span>
                  </summary>
                  <ol className="mt-1 space-y-1 border-s border-rule ps-3">
                    {node.children.map((c) => (
                      <li key={c.slug}>
                        <Link
                          prefetch={false}
                          href={link(c.slug)}
                          data-slug={c.slug}
                          aria-current={c.slug === current ? "page" : undefined}
                          className={`block leading-7 text-ink-soft hover:text-accent ${c.slug === current ? "font-bold text-accent" : ""}`}
                        >
                          {sectionTitle(c, lang)}
                        </Link>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
