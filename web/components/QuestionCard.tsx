import Link from "next/link";
import { bookTitle, sectionTitle } from "@/lib/api";
import { digits, href, t, type Lang } from "@/lib/i18n";
import { m } from "@/lib/i18n-modes";
import type { Linked, ResolvedQuestion } from "@/lib/questions";

const link = (lang: Lang, x: Linked) => href(lang, `/books/${x.book.slug}/${x.section.slug}/`);

function pages(x: Linked, lang: Lang) {
  const { page_from: a, page_to: b } = x.section;
  if (!a) return "";
  return `${t(lang).page} ${digits(a, lang)}${b && b !== a ? `–${digits(b, lang)}` : ""}`;
}

/**
 * A reader's question, answered by the book: the author's heading, the author's own paragraphs
 * (lib/questions.ts checks they are), the page, and a way into the full discussion. `compact` (home
 * page) quotes at most two paragraphs and leaves out the related sections.
 */
export function QuestionCard({ item, lang, compact = false, level = 3 }: { item: ResolvedQuestion; lang: Lang; compact?: boolean; level?: 2 | 3 }) {
  const H = level === 2 ? "h2" : "h3";
  const d = t(lang);
  const dm = m(lang);
  const quote = compact ? item.quote.slice(0, 2) : item.quote;
  const cut = item.quote.length > quote.length;
  return (
    <article id={item.key} className="card flex flex-col p-5" aria-labelledby={`q-${item.key}`}>
      <H id={`q-${item.key}`} className="text-lg font-bold leading-9">{item.q}</H>
      <div className="mt-3 rounded-xl border-s-4 border-accent bg-accent-soft px-4 py-3">
        <p className="text-xs text-muted">{dm.qFromBook}</p>
        <p className="font-bold text-accent">{sectionTitle(item.answer.section, lang)}</p>
        {quote.length > 0 && (
          <blockquote className="mt-2 space-y-1 text-[0.95rem] text-ink-soft">
            {quote.map((p, i) => <p key={i} className={compact ? "line-clamp-3" : undefined}>{p}</p>)}
            {cut && <p aria-hidden="true">…</p>}
          </blockquote>
        )}
        <p className="mt-2 text-xs text-muted">
          {bookTitle(item.answer.book, lang)}{pages(item.answer, lang) && <> · {pages(item.answer, lang)}</>}
        </p>
        {item.machine && <p className="mt-1 text-xs text-muted">{d.translationNotice}</p>}
      </div>
      <div className="mt-auto pt-4">
        <Link prefetch={false} href={link(lang, item.answer)} className="inline-block rounded-lg bg-accent px-4 leading-10 text-paper hover:opacity-90">
          {dm.qReadFull}
        </Link>
      </div>
      {!compact && item.more.length > 0 && (
        <div className="mt-4 border-t border-rule pt-3 text-sm">
          <p className="font-bold">{dm.qMore}</p>
          <ul className="mt-1 space-y-1">
            {item.more.map((x) => (
              <li key={`${x.book.slug}/${x.section.slug}`}>
                <Link prefetch={false} href={link(lang, x)} className="text-ink-soft underline decoration-rule underline-offset-4 hover:text-accent hover:decoration-accent">{sectionTitle(x.section, lang)}</Link>
                <span className="text-xs text-muted"> · {bookTitle(x.book, lang)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
