import Link from "next/link";
import { type BookExport, outline, sectionTitle } from "@/lib/api";
import { digits, href, t, type Lang } from "@/lib/i18n";

/** The book's contents (فہرستِ مضامین). On reader pages the current chapter is expanded and highlighted. */
export function BookOutline({ book, lang, current }: { book: BookExport; lang: Lang; current?: string }) {
  const d = t(lang);
  const tree = outline(book);
  const currentParent = book.sections.find((s) => s.slug === current)?.parent_slug;
  const link = (slug: string) => href(lang, `/books/${book.slug}/${slug}/`);
  return (
    <nav aria-label={d.contents} className="text-[0.95rem]">
      <p className="mb-2 font-bold text-accent">{d.contents}</p>
      <ol className="space-y-1 border-s border-rule ps-3">
        {tree.map((node) => {
          const open = !current || node.slug === current || node.slug === currentParent;
          return (
            <li key={node.slug}>
              <Link
                href={link(node.slug)}
                aria-current={node.slug === current ? "page" : undefined}
                className={`block leading-8 hover:text-accent ${node.slug === current ? "font-bold text-accent" : node.kind === "front" ? "text-muted" : ""}`}
              >
                {sectionTitle(node, lang)}
              </Link>
              {node.children.length > 0 && (
                <details open={open} className="group">
                  <summary className="cursor-pointer list-none text-xs text-muted">
                    <span className="group-open:hidden">＋ {d.issuesOpen(digits(node.children.length, lang))}</span>
                    <span className="hidden group-open:inline">－</span>
                  </summary>
                  <ol className="mt-1 space-y-1 border-s border-rule ps-3">
                    {node.children.map((c) => (
                      <li key={c.slug}>
                        <Link
                          href={link(c.slug)}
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
