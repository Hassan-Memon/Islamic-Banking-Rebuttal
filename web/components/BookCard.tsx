import Link from "next/link";
import { type BookExport, bookSubtitle, bookTitle, personName, readableSections } from "@/lib/api";
import { digits, href, t, type Lang } from "@/lib/i18n";

/** Text-only book card: geometric emblem instead of a cover image (no images of living beings). */
export function BookCard({ book, lang }: { book: BookExport; lang: Lang }) {
  const d = t(lang);
  const n = readableSections(book).filter((s) => s.kind === "issue").length;
  const subtitle = bookSubtitle(book, lang);
  return (
    <Link href={href(lang, `/books/${book.slug}/`)} className="group flex flex-col rounded-2xl border border-rule bg-paper p-5 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-sm">
      <div className="flex h-24 items-center justify-center rounded-xl bg-accent-soft text-accent">
        <svg width="56" height="56" viewBox="0 0 64 64" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="14" y="14" width="36" height="36" />
            <rect x="14" y="14" width="36" height="36" transform="rotate(45 32 32)" />
            <circle cx="32" cy="32" r="9" />
          </g>
        </svg>
      </div>
      <h3 className="mt-4 text-xl font-bold group-hover:text-accent">{bookTitle(book, lang)}</h3>
      {subtitle && <p className="mt-1 text-sm text-ink-soft line-clamp-2">{subtitle}</p>}
      <p className="mt-auto pt-3 text-sm text-muted">
        {d.issuesCount(digits(n, lang))} · {d.by}: {personName(book.author, lang)}
      </p>
    </Link>
  );
}
