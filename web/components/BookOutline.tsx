import Link from "next/link";
import { type BookExport, chapterOf, type OutlineNode, outline, sectionTitle } from "@/lib/api";
import { digits, href, t, type Lang } from "@/lib/i18n";
import { numberedIssues, withoutNumber } from "@/lib/toc-core";

const isEndorsement = (n: OutlineNode) => n.template === "endorsement";

/** «۲ مسائل» only when the sub-headings are مسائل; an اقول or a عبارت is a sub-heading, not an issue. */
function kidsLabel(node: OutlineNode, lang: Lang) {
  const d = t(lang);
  const n = digits(node.children.length, lang);
  return node.children.every((c) => c.kind === "issue") ? d.issuesOpen(n) : d.subsOpen(n);
}

/** The main مسائل of a review book, by slug (lib/toc-core.ts numberedIssues). */
const mainIssues = (tree: OutlineNode[]) => numberedIssues(tree.map((n) => ({ slug: n.slug, title: n.title_ur })));

/** Consecutive تقاریظ become one row: twelve rows reading «تقریظ» tell a reader nothing. */
type Row = { node: OutlineNode } | { endorsements: OutlineNode[] };
function rows(tree: OutlineNode[]): Row[] {
  const out: Row[] = [];
  for (const node of tree) {
    const prev = out[out.length - 1];
    if (isEndorsement(node) && prev && "endorsements" in prev) prev.endorsements.push(node);
    else if (isEndorsement(node)) out.push({ endorsements: [node] });
    else out.push({ node });
  }
  return out.map((r) => ("endorsements" in r && r.endorsements.length === 1 ? { node: r.endorsements[0] } : r));
}

function Chevron() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" className="inline-block transition-transform rtl:rotate-180 group-open:rotate-90">
      <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Num({ n, lang }: { n: number; lang: Lang }) {
  return (
    <span className="inline-grid h-7 min-w-7 shrink-0 place-items-center rounded-full bg-accent-soft px-1 text-sm font-bold text-accent">
      {digits(n, lang)}
    </span>
  );
}

/**
 * The book's contents (فہرستِ مضامین). On reader pages only the current chapter's sections are
 * rendered (expanded and highlighted); other chapters show their count and open on their own page.
 * This keeps a 190-section book from repeating its whole outline in every page's HTML and payload.
 * On the book page every chapter's sections start closed. A review book's numbered مسائل are marked.
 * `rootsOnly` lists chapters alone (book pages that already show a path or checklist).
 * `only` limits it to some sections (a book read one part at a time: that part's contents alone).
 * `heading`: the title as an h2 (the book page); `bare`: no title (it sits in a summary that has one).
 */
export function BookOutline({ book, lang, current, rootsOnly = false, only, title, heading = false, bare = false }: {
  book: BookExport; lang: Lang; current?: string; rootsOnly?: boolean; only?: string[]; title?: string;
  heading?: boolean; bare?: boolean;
}) {
  const d = t(lang);
  const keep = only ? new Set(only) : null;
  const tree = keep
    ? outline(book).filter((n) => keep.has(n.slug)).map((n) => ({ ...n, children: n.children.filter((c) => keep.has(c.slug)) }))
    : outline(book);
  const marks = mainIssues(tree);
  const currentParent = current ? chapterOf(book, current) : undefined;
  const link = (slug: string) => href(lang, `/books/${book.slug}/${slug}/`);

  const item = (node: OutlineNode) => {
    const open = node.slug === current || node.slug === currentParent;
    const mark = marks.get(node.slug);
    const label = mark ? withoutNumber(sectionTitle(node, lang)) : sectionTitle(node, lang);
    return (
      <li key={node.slug} className={mark ? "pt-3" : undefined}>
        <Link
          prefetch={false}
          href={link(node.slug)}
          data-slug={node.slug}
          aria-current={node.slug === current ? "page" : undefined}
          className={`flex items-start gap-2 leading-8 hover:text-accent ${node.slug === current || mark ? "font-bold text-accent" : node.kind === "front" ? "text-muted" : ""}`}
        >
          {mark && <Num n={mark} lang={lang} />}
          <span>{label}</span>
        </Link>
        {node.children.length > 0 && (rootsOnly || (current && !open)) && (
          <span className="block text-xs text-muted">{kidsLabel(node, lang)}</span>
        )}
        {node.children.length > 0 && !rootsOnly && (!current || open) && (
          <details open={open} className="group">
            <summary className="flex cursor-pointer list-none items-center gap-1 text-xs text-muted hover:text-accent [&::-webkit-details-marker]:hidden">
              <Chevron /> {kidsLabel(node, lang)}
            </summary>
            <ol className="mt-1 space-y-1 border-s border-rule ps-3">
              {node.children.map((c) => (
                <li key={c.slug} className={c.depth === 2 ? "ps-4 text-[0.9rem]" : undefined}>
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
  };

  const group = (nodes: OutlineNode[]) => {
    const inside = nodes.some((n) => n.slug === current || n.slug === currentParent);
    return (
      <li key={`e-${nodes[0].slug}`}>
        <details open={inside} className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 leading-8 hover:text-accent [&::-webkit-details-marker]:hidden">
            <Chevron /> {d.endorsements} <span className="text-xs text-muted">({digits(nodes.length, lang)})</span>
          </summary>
          <ol className="mt-1 space-y-1 border-s border-rule ps-3">
            {nodes.map((n) => (
              <li key={n.slug}>
                <Link
                  prefetch={false}
                  href={link(n.slug)}
                  data-slug={n.slug}
                  aria-current={n.slug === current ? "page" : undefined}
                  className={`block leading-7 text-ink-soft hover:text-accent ${n.slug === current ? "font-bold text-accent" : ""}`}
                >
                  {sectionTitle(n, lang)}
                  {/* The endorsing scholar's name is often the section under it. */}
                  {n.children[0] && <span className="text-muted"> — {sectionTitle(n.children[0], lang)}</span>}
                </Link>
              </li>
            ))}
          </ol>
        </details>
      </li>
    );
  };

  return (
    <nav aria-label={d.contents} className="text-[0.95rem]" data-outline="">
      {!bare && (heading
        ? <h2 className="mb-3 text-xl font-bold text-accent">{title ?? d.contents}</h2>
        : <p className="mb-2 font-bold text-accent">{title ?? d.contents}</p>)}
      <ol className="space-y-1 border-s border-rule ps-3">
        {rows(tree).map((r) => ("endorsements" in r ? group(r.endorsements) : item(r.node)))}
      </ol>
    </nav>
  );
}

/**
 * A review book's page, above its full contents: the parts a reader looks for (the introduction,
 * the تقاریظ, each numbered مسئلہ, the appendix) in a short list instead of a hundred and ninety rows.
 * The chapters after the last مسئلہ are one closed row («دیگر مباحث»), so nothing is left out.
 * Null when the book has no numbered مسائل; the page then shows the full contents as before.
 */
export const hasBookMap = (book: BookExport) => mainIssues(outline(book)).size >= 2;

type Entry = { slug: string; label: string; n?: number; note?: string };

function MapRow({ e, link, lang }: { e: Entry; link: (slug: string) => string; lang: Lang }) {
  return (
    <Link prefetch={false} href={link(e.slug)} className="flex items-start gap-3 px-4 py-2 leading-8 hover:bg-accent-soft">
      {e.n !== undefined ? <Num n={e.n} lang={lang} /> : <span className="inline-block min-w-7" aria-hidden="true" />}
      <span className={e.n !== undefined ? "font-bold" : ""}>{e.label}</span>
      {e.note && <span className="text-sm text-muted">({e.note})</span>}
    </Link>
  );
}

export function BookMap({ book, lang }: { book: BookExport; lang: Lang }) {
  const d = t(lang);
  const tree = outline(book);
  const marks = mainIssues(tree);
  if (marks.size < 2) return null; // hasBookMap
  const link = (slug: string) => href(lang, `/books/${book.slug}/${slug}/`);
  const firstMark = tree.findIndex((n) => marks.has(n.slug));
  const lastMark = tree.findLastIndex((n) => marks.has(n.slug));
  const firstEnd = tree.findIndex(isEndorsement);
  const lastEnd = tree.findLastIndex(isEndorsement);
  const endorsements = tree.filter(isEndorsement);
  const entry = (n: OutlineNode, extra: Partial<Entry> = {}): Entry => ({
    slug: n.slug, label: sectionTitle(n, lang), ...(n.children.length ? { note: digits(n.children.length, lang) } : {}), ...extra,
  });

  const head: Entry[] = [];
  const more: Entry[] = [];
  const tail: Entry[] = [];
  tree.forEach((node, i) => {
    if (i < firstMark) {
      // Before the تقاریظ: only headings with sections of their own. Between them and (۱): every heading.
      if (i === firstEnd) head.push({ slug: node.slug, label: d.endorsements, note: digits(endorsements.length, lang) });
      else if (!isEndorsement(node) && node.kind === "chapter" && (firstEnd < 0 || i < firstEnd ? node.children.length > 0 : i > lastEnd)) head.push(entry(node));
    } else if (marks.has(node.slug)) {
      head.push(entry(node, { label: withoutNumber(sectionTitle(node, lang)), n: marks.get(node.slug) }));
    } else if (node.kind === "appendix") {
      tail.push(entry(node));
    } else if (i > lastMark) {
      more.push(entry(node));
    }
  });

  return (
    <nav aria-labelledby="in-this-book">
      <h2 id="in-this-book" className="mb-3 text-xl font-bold text-accent">{d.inThisBook}</h2>
      <ol className="divide-y divide-rule overflow-hidden rounded-2xl border border-rule bg-paper-2">
        {head.map((e) => <li key={e.slug}><MapRow e={e} link={link} lang={lang} /></li>)}
        {more.length > 0 && (
          <li>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2 leading-8 hover:bg-accent-soft [&::-webkit-details-marker]:hidden">
                <span className="inline-grid min-w-7 place-items-center text-muted"><Chevron /></span>
                <span>{d.otherTopics}</span>
                <span className="text-sm text-muted">({digits(more.length, lang)})</span>
              </summary>
              <ol className="divide-y divide-rule border-t border-rule bg-paper">
                {more.map((e) => <li key={e.slug}><MapRow e={e} link={link} lang={lang} /></li>)}
              </ol>
            </details>
          </li>
        )}
        {tail.map((e) => <li key={e.slug}><MapRow e={e} link={link} lang={lang} /></li>)}
      </ol>
    </nav>
  );
}
