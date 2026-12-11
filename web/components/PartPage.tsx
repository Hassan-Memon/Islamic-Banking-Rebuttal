import type { Metadata } from "next";
import Link from "next/link";
import { BookOutline } from "@/components/BookOutline";
import { Breadcrumb } from "@/components/Breadcrumb";
import { partHref, partLabel, partSlug, PrimerPath } from "@/components/ModeViews";
import { ShowProgress } from "@/components/Progress";
import { type BookExport, bookTitle, sectionHasLang } from "@/lib/api";
import { digits, href, LANGS, t, type Lang } from "@/lib/i18n";
import { m } from "@/lib/i18n-modes";
import { ogImage } from "@/lib/og";
import { openGraph } from "@/lib/seo";
import { bookParts, minutes, partSteps } from "@/lib/units";

/**
 * One part of a book read a part at a time (چار مسائل: the introduction, then each مسئلہ):
 * its learning path and its own contents only, with the way on to the next part.
 * Served by the section route at /books/<book>/masala-<n>/ (a route of its own would generate no
 * page in a language without such a book, which a static export does not allow).
 */
export type PartPageData = NonNullable<ReturnType<typeof loadPart>>;

/** Part slugs of a book in a language, for the section route's generateStaticParams. */
export function partSlugs(book: BookExport, lang: Lang): string[] {
  return bookParts(book).filter((p) => p.sections.some((s) => sectionHasLang(s, lang))).map((p) => partSlug(p.n));
}

/** The part a URL slug names, or null when the slug is not a part of this book in this language. */
export function loadPart(book: BookExport, lang: Lang, slug: string) {
  const parts = bookParts(book);
  const i = parts.findIndex((p) => partSlug(p.n) === slug);
  if (i < 0) return null;
  const shown = (k: number) => parts[k]?.sections.some((s) => sectionHasLang(s, lang)) ?? false;
  if (!shown(i)) return null;
  return {
    lang, book, parts, part: parts[i],
    prev: i > 0 && shown(i - 1) ? parts[i - 1] : null,
    next: shown(i + 1) ? parts[i + 1] : null,
  };
}

export function partMetadata({ lang, book, parts, part }: PartPageData): Metadata {
  const path = `/books/${book.slug}/${partSlug(part.n)}/`;
  const langs = LANGS.filter((l) => book.languages.includes(l) && part.sections.some((s) => sectionHasLang(s, l)));
  return {
    title: `${partLabel(part, parts, lang)} — ${bookTitle(book, lang)}`,
    description: `${bookTitle(book, lang)}: ${partLabel(part, parts, lang)}`,
    openGraph: openGraph(lang, path, { type: "book", title: partLabel(part, parts, lang), images: [{ ...ogImage(book.slug, lang), alt: bookTitle(book, lang) }] }),
    alternates: {
      canonical: href(lang, path),
      languages: { ...Object.fromEntries(langs.map((l) => [l, href(l, path)])), "x-default": href("ur", path) },
    },
  };
}

export function PartPage({ lang, book, parts, part, prev, next }: PartPageData) {
  const d = t(lang);
  const dm = m(lang);
  const sections = part.sections.filter((s) => sectionHasLang(s, lang));
  const first = sections[0];
  const label = partLabel(part, parts, lang);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Breadcrumb
        label={d.breadcrumb}
        items={[
          { href: href(lang), label: d.nav.home },
          { href: href(lang, "/books/"), label: d.nav.books },
          { href: href(lang, `/books/${book.slug}/`), label: bookTitle(book, lang) },
          { label },
        ]}
      />
      <header className="mt-6 rounded-2xl border border-rule bg-paper-2 p-6 md:p-8 [background-image:radial-gradient(circle_at_top_right,var(--accent-soft),transparent_60%)]">
        <p className="text-sm text-muted">{bookTitle(book, lang)}</p>
        <h1 className="mt-1 text-3xl md:text-4xl font-bold text-accent">{label}</h1>
        <p className="mt-3 text-sm text-muted">
          {d.sectionsCount(digits(sections.length, lang), digits(sections.filter((s) => s.kind === "issue").length, lang))} · {dm.minutes(digits(minutes(sections), lang))}
        </p>
        {first && (
          <div className="mt-5">
            <Link href={href(lang, `/books/${book.slug}/${first.slug}/`)} className="rounded-lg bg-accent px-5 leading-10 text-paper hover:opacity-90">
              {d.startReading}
            </Link>
          </div>
        )}
      </header>

      <PrimerPath book={book} lang={lang} steps={partSteps(book, part)} intro={false} />
      <ShowProgress book={book.slug} />

      <div className="mt-10 rounded-2xl border border-rule p-5">
        <BookOutline book={book} lang={lang} only={sections.map((s) => s.slug)} title={dm.partContents} />
      </div>

      <nav aria-label={`${dm.prevPart} / ${dm.nextPart}`} className="mt-10 grid gap-4 sm:grid-cols-2">
        {prev ? (
          <Link href={partHref(lang, book, prev.n)} className="rounded-lg border border-rule p-4 hover:border-accent">
            <span className="text-sm text-muted">{dm.prevPart}</span>
            <span className="block">{partLabel(prev, parts, lang)}</span>
          </Link>
        ) : (
          <Link href={href(lang, `/books/${book.slug}/`)} className="rounded-lg border border-rule p-4 hover:border-accent">
            <span className="text-sm text-muted">{bookTitle(book, lang)}</span>
            <span className="block">{dm.allParts}</span>
          </Link>
        )}
        {next && (
          <Link href={partHref(lang, book, next.n)} className="rounded-lg border border-accent p-4 text-end hover:bg-accent-soft">
            <span className="text-sm text-muted">{dm.nextPart}</span>
            <span className="block font-bold text-accent">{partLabel(next, parts, lang)}</span>
          </Link>
        )}
      </nav>
    </div>
  );
}
