import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOutline } from "@/components/BookOutline";
import { Breadcrumb } from "@/components/Breadcrumb";
import { ContinueReading } from "@/components/ContinueReading";
import { AlternateLinks } from "@/components/LanguageMenu";
import { DossierLanding, PartsLanding, PrimerPath } from "@/components/ModeViews";
import { ShowProgress } from "@/components/Progress";
import {
  type BookExport, bookSubtitle, bookTitle, getBook, getBooksIn, personName, readableSections, reviewedTitle,
  sectionHasLang,
} from "@/lib/api";
import { digits, href, isLang, LANGS, META, t, type Lang } from "@/lib/i18n";
import { ogImage } from "@/lib/og";
import { SITE } from "@/lib/site";
import { bookParts } from "@/lib/units";

type Params = { lang: string; book: string };

export async function generateStaticParams({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) return [];
  return (await getBooksIn(params.lang)).map((b) => ({ book: b.slug }));
}

async function load(params: Promise<Params>) {
  const { lang, book: slug } = await params;
  if (!isLang(lang)) notFound();
  const book = await getBook(slug).catch(() => null);
  if (!book || !book.languages.includes(lang)) notFound();
  return { lang: lang as Lang, book };
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { lang, book } = await load(params);
  const path = `/books/${book.slug}/`;
  const langs = LANGS.filter((l) => book.languages.includes(l));
  return {
    title: bookTitle(book, lang),
    description: (lang === "ur" ? book.description_ur : "") || bookSubtitle(book, lang) || bookTitle(book, lang),
    openGraph: { type: "book", title: bookTitle(book, lang), images: [{ ...ogImage(book.slug, lang), alt: bookTitle(book, lang) }] },
    alternates: {
      canonical: href(lang, path),
      languages: { ...Object.fromEntries(langs.map((l) => [l, href(l, path)])), "x-default": href("ur", path) },
    },
  };
}

function size(bytes: number, lang: Lang) {
  const mb = bytes / 2 ** 20;
  return `${digits(mb >= 10 ? mb.toFixed(0) : mb.toFixed(1), lang)} MB`;
}

function Downloads({ book, lang }: { book: BookExport; lang: Lang }) {
  const d = t(lang);
  if (!book.files.length) return null;
  const byLang = LANGS.map((l) => ({ l, files: book.files.filter((f) => f.lang === l) })).filter((x) => x.files.length);
  return (
    <section aria-labelledby="downloads" className="mt-8 rounded-2xl border border-rule p-5">
      <h2 id="downloads" className="text-lg font-bold">{d.downloads}</h2>
      <ul className="mt-3 space-y-2">
        {byLang.map(({ l, files }) => (
          <li key={l} className="flex flex-wrap items-center gap-2">
            <span className="min-w-28 text-ink-soft">{d.langNames[l]}</span>
            {files.map((f) => (
              <a
                key={f.kind}
                href={f.url}
                download
                hrefLang={l}
                className="rounded-lg border border-accent px-3 leading-9 text-sm text-accent hover:bg-accent-soft"
              >
                <span className="font-latin">{d.downloadKinds[f.kind]}</span> · <span dir="ltr">{size(f.size_bytes, lang)}</span>
              </a>
            ))}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">{d.downloadNote}</p>
    </section>
  );
}

export default async function BookPage({ params }: { params: Promise<Params> }) {
  const { lang, book } = await load(params);
  const d = t(lang);
  const sections = readableSections(book).filter((s) => sectionHasLang(s, lang));
  const first = sections[0];
  const issues = sections.filter((s) => s.kind === "issue").length;
  const reviewed = reviewedTitle(book, lang);
  const subtitle = bookSubtitle(book, lang);
  const path = `/books/${book.slug}/`;
  const hasParts = bookParts(book).length > 0;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: bookTitle(book, lang),
    alternateName: lang === "ur" ? book.title_en || undefined : book.title_ur,
    inLanguage: lang,
    url: `${SITE.url}${href(lang, path)}`,
    author: book.author ? { "@type": "Person", name: personName(book.author, lang) } : undefined,
    workTranslation: lang === "ur"
      ? book.languages.filter((l) => l !== "ur").map((l) => ({ "@type": "Book", inLanguage: l, url: `${SITE.url}${href(l, path)}` }))
      : undefined,
    translationOfWork: lang !== "ur" ? { "@type": "Book", name: book.title_ur, inLanguage: "ur", url: `${SITE.url}${href("ur", path)}` } : undefined,
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Breadcrumb
        label={d.breadcrumb}
        items={[{ href: href(lang), label: d.nav.home }, { href: href(lang, "/books/"), label: d.nav.books }, { label: bookTitle(book, lang) }]}
      />
      <header className="mt-6 rounded-2xl border border-rule bg-paper-2 p-6 md:p-8 [background-image:radial-gradient(circle_at_top_right,var(--accent-soft),transparent_60%)]">
        <h1 className="text-3xl md:text-4xl font-bold text-accent">{bookTitle(book, lang)}</h1>
        {subtitle && <p className="mt-2 text-ink-soft">{subtitle}</p>}
        {book.author && <p className="mt-3">{d.by}: {personName(book.author, lang)}</p>}
        {reviewed && <p className="mt-1 text-sm text-muted">{d.reviewOf(reviewed)}</p>}
        <p className="mt-3 text-sm text-muted">{d.sectionsCount(digits(sections.length, lang), digits(issues, lang))}</p>
        <div className="mt-2">
          <AlternateLinks
            label={d.alsoIn}
            links={book.languages.filter((l) => l !== lang).map((l) => ({ lang: l, href: href(l, path) }))}
          />
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          {first && (
            <Link href={href(lang, `/books/${book.slug}/${first.slug}/`)} className="rounded-lg bg-accent px-5 leading-10 text-paper hover:opacity-90">
              {d.startReading}
            </Link>
          )}
          <ContinueReading book={book.slug} lang={lang} label={d.toc.continueReading} />
          {book.pdf_url && (
            <a href={book.pdf_url} className="rounded-lg border border-accent px-5 leading-10 text-accent hover:bg-accent-soft" dir={META[lang].dir}>
              PDF
            </a>
          )}
        </div>
      </header>
      {hasParts && (
        <>
          <PartsLanding book={book} lang={lang} />
          <ShowProgress book={book.slug} />
        </>
      )}
      {book.reading_mode === "primer" && !hasParts && (
        <>
          <PrimerPath book={book} lang={lang} />
          <ShowProgress book={book.slug} />
        </>
      )}
      {book.reading_mode === "dossier" && <DossierLanding book={book} lang={lang} />}
      <Downloads book={book} lang={lang} />
      {book.reading_mode === "review" ? (
        <div className="mt-10" id="contents">
          <BookOutline book={book} lang={lang} />
        </div>
      ) : hasParts ? null : (
        <details className="mt-10 rounded-2xl border border-rule p-5" id="contents">
          <summary className="cursor-pointer font-bold text-accent">{d.contents}</summary>
          <div className="mt-4"><BookOutline book={book} lang={lang} rootsOnly /></div>
        </details>
      )}
    </div>
  );
}
