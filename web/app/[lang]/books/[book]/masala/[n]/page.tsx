import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOutline } from "@/components/BookOutline";
import { Breadcrumb } from "@/components/Breadcrumb";
import { partHref, partLabel, PrimerPath } from "@/components/ModeViews";
import { ShowProgress } from "@/components/Progress";
import { bookTitle, getBook, getBooksIn, sectionHasLang } from "@/lib/api";
import { digits, href, isLang, LANGS, t, type Lang } from "@/lib/i18n";
import { m } from "@/lib/i18n-modes";
import { ogImage } from "@/lib/og";
import { bookParts, minutes, partSteps } from "@/lib/units";

/**
 * One part of a book read a part at a time (چار مسائل: the introduction, then each مسئلہ):
 * its learning path and its own contents only, with the way on to the next part.
 */
type Params = { lang: string; book: string; n: string };

export async function generateStaticParams({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) return [];
  const lang = params.lang;
  const books = await getBooksIn(lang);
  return books.flatMap((b) =>
    bookParts(b).filter((p) => p.sections.some((s) => sectionHasLang(s, lang))).map((p) => ({ book: b.slug, n: String(p.n) })),
  );
}

async function load(params: Promise<Params>) {
  const { lang, book: slug, n } = await params;
  if (!isLang(lang)) notFound();
  const book = await getBook(slug).catch(() => null);
  if (!book || !book.languages.includes(lang)) notFound();
  const parts = bookParts(book);
  const i = parts.findIndex((p) => String(p.n) === n);
  if (i < 0) notFound();
  const shown = (k: number) => parts[k]?.sections.some((s) => sectionHasLang(s, lang as Lang)) ?? false;
  if (!shown(i)) notFound();
  return {
    lang: lang as Lang, book, parts, part: parts[i],
    prev: i > 0 && shown(i - 1) ? parts[i - 1] : null,
    next: shown(i + 1) ? parts[i + 1] : null,
  };
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { lang, book, parts, part } = await load(params);
  const path = `/books/${book.slug}/masala/${part.n}/`;
  const langs = LANGS.filter((l) => book.languages.includes(l) && part.sections.some((s) => sectionHasLang(s, l)));
  return {
    title: `${partLabel(part, parts, lang)} — ${bookTitle(book, lang)}`,
    description: `${bookTitle(book, lang)}: ${partLabel(part, parts, lang)}`,
    openGraph: { type: "book", title: partLabel(part, parts, lang), images: [{ ...ogImage(book.slug, lang), alt: bookTitle(book, lang) }] },
    alternates: {
      canonical: href(lang, path),
      languages: { ...Object.fromEntries(langs.map((l) => [l, href(l, path)])), "x-default": href("ur", path) },
    },
  };
}

export default async function PartPage({ params }: { params: Promise<Params> }) {
  const { lang, book, parts, part, prev, next } = await load(params);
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
