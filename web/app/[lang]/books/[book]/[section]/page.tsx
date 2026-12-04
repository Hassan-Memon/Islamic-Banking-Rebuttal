import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlockView, layoutBlocks } from "@/components/BlockView";
import { BookOutline } from "@/components/BookOutline";
import { Breadcrumb } from "@/components/Breadcrumb";
import { CopyHandler } from "@/components/CopyHandler";
import { CorrectionLink } from "@/components/CorrectionLink";
import { AlternateLinks } from "@/components/LanguageMenu";
import { DisplayToggle } from "@/components/TranslationToggle";
import { ViewToggle } from "@/components/ViewToggle";
import {
  bookTitle, getBook, getBooksIn, neighbours, personName, readableSections, reviewedTitle, sectionHasLang,
  sectionTitle, translationOf,
} from "@/lib/api";
import { digits, href, isLang, LANGS, t, type Lang } from "@/lib/i18n";
import { normalizeForSearch } from "@/lib/normalize";
import { SITE } from "@/lib/site";
import { strip } from "@/lib/text";

type Params = { lang: string; book: string; section: string };

export async function generateStaticParams({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) return [];
  const lang = params.lang;
  const books = await getBooksIn(lang);
  return books.flatMap((b) =>
    readableSections(b).filter((s) => sectionHasLang(s, lang)).map((s) => ({ book: b.slug, section: s.slug })),
  );
}

async function load(params: Promise<Params>) {
  const { lang, book: bookSlug, section: sectionSlug } = await params;
  if (!isLang(lang)) notFound();
  const book = await getBook(bookSlug).catch(() => null);
  const section = book ? readableSections(book).find((s) => s.slug === sectionSlug) : undefined;
  if (!book || !section || !book.languages.includes(lang) || !sectionHasLang(section, lang)) notFound();
  const path = `/books/${book.slug}/${section.slug}/`;
  const langs = LANGS.filter((l) => book.languages.includes(l) && sectionHasLang(section, l));
  return { lang: lang as Lang, book, section, path, langs };
}

/** Plain text of a block in the page language (for descriptions and the search index). */
function blockText(lang: Lang, b: { role: string; text_ur: string; translations: { lang: string; text: string; cite: string }[] }) {
  if (lang === "ur") return `${b.text_ur}`;
  const tr = b.translations.find((x) => x.lang === lang);
  if (b.role === "arabic") return `${b.text_ur} ${tr?.text ?? ""}`;
  return tr?.text || "";
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { lang, book, section, path, langs } = await load(params);
  const first = section.blocks.find((b) => b.role !== "arabic" && b.role !== "heading");
  const description = strip(first ? blockText(lang, first) : "") || bookTitle(book, lang);
  const title = sectionTitle(section, lang);
  return {
    title: `${lang === "ur" && section.question_ur ? section.question_ur : title} — ${bookTitle(book, lang)}`,
    description: description.slice(0, 155),
    alternates: {
      canonical: href(lang, path),
      languages: { ...Object.fromEntries(langs.map((l) => [l, href(l, path)])), "x-default": href("ur", path) },
    },
    openGraph: { type: "article", title },
  };
}

export default async function SectionPage({ params }: { params: Promise<Params> }) {
  const { lang, book, section, path, langs } = await load(params);
  const d = t(lang);
  const { prev, next } = neighbours(book, section.slug);
  const parent = section.parent_slug ? book.sections.find((s) => s.slug === section.parent_slug) : undefined;
  const children = book.sections.filter((s) => s.parent_slug === section.slug && sectionHasLang(s, lang));
  const reviewed = reviewedTitle(book, lang);
  const quotationLabel = reviewed ? `${d.quotation} — «${reviewed}»` : d.quotation;
  const laid = layoutBlocks(section.blocks);
  const title = sectionTitle(section, lang);
  const url = `${SITE.url}${href(lang, path)}`;
  const machine = lang !== "ur" && section.blocks.some((b) => translationOf(b, lang)?.status === "machine");
  const otherLangs = langs.filter((l) => l !== lang);
  const link = (slug: string) => href(lang, `/books/${book.slug}/${slug}/`);
  const prevOk = prev && sectionHasLang(prev, lang) ? prev : null;
  const nextOk = next && sectionHasLang(next, lang) ? next : null;

  const crumbs = [
    { href: href(lang), label: d.nav.home },
    { href: href(lang, `/books/${book.slug}/`), label: bookTitle(book, lang) },
    ...(parent ? [{ href: link(parent.slug), label: sectionTitle(parent, lang) }] : []),
    { label: title },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Chapter",
        name: title,
        url,
        inLanguage: lang,
        isPartOf: { "@type": "Book", name: bookTitle(book, lang), author: book.author ? { "@type": "Person", name: personName(book.author, lang) } : undefined },
        ...(lang !== "ur" ? { translationOfWork: { "@type": "Chapter", name: section.title_ur, inLanguage: "ur", url: `${SITE.url}${href("ur", path)}` } } : {}),
        pageStart: section.page_from ?? undefined,
        pageEnd: section.page_to ?? undefined,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map((c, i) => ({
          "@type": "ListItem", position: i + 1, name: c.label, item: c.href ? `${SITE.url}${c.href}` : url,
        })),
      },
    ],
  };

  // Hidden copy for the static search index (Pagefind); Urdu/Arabic normalised, see lib/normalize.ts.
  const raw = [title, ...section.blocks.map((b) => blockText(lang, b))].join(" ");
  const searchText = lang === "en" ? strip(raw) : normalizeForSearch(raw, lang);

  const labels = {
    quotation: d.quotation, review: d.review, original: d.originalLabel, stale: d.staleNotice,
    untranslated: d.untranslated, copy: d.copy,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <CopyHandler title={`${title} — ${bookTitle(book, lang)}`} copiedLabel={d.copied} />
      <Breadcrumb items={crumbs} label={d.breadcrumb} />

      <div className="mt-4 grid gap-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <aside className="order-2 lg:order-1">
          <div className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <BookOutline book={book} lang={lang} current={section.slug} />
          </div>
        </aside>

        <article className="order-1 lg:order-2 min-w-0" id="reader">
          <header className="border-b border-rule pb-4">
            {lang === "ur" && section.question_ur && <p className="text-accent">{section.question_ur}</p>}
            <h1 className="text-2xl md:text-3xl font-bold">{title}</h1>
            <p className="mt-1 text-sm text-muted">
              {book.author && <>{d.by}: {personName(book.author, lang)} · </>}
              {bookTitle(book, lang)}
              {section.page_from && (
                <> · {d.page} {digits(section.page_from, lang)}
                  {section.page_to && section.page_to !== section.page_from && <>–{digits(section.page_to, lang)}</>}
                </>
              )}
            </p>
            <AlternateLinks label={d.alsoIn} links={otherLangs.map((l) => ({ lang: l, href: href(l, path) }))} />
            {machine && <p className="notice mt-3">{d.translationNotice}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <ViewToggle labels={{ group: d.viewLabel, full: d.full, headings: d.headingsOnly }} />
              {lang === "ur" && otherLangs.length > 0 && (
                <DisplayToggle
                  name="translation"
                  label={d.showTranslation}
                  options={[{ value: "off", label: d.translationOff }, ...otherLangs.map((l) => ({ value: l, label: d.langNames[l], lang: "ur" }))]}
                />
              )}
              {lang !== "ur" && (
                <DisplayToggle
                  name="original"
                  label={d.showOriginal}
                  options={[{ value: "off", label: d.translationOff }, { value: "on", label: d.langNames.ur }]}
                />
              )}
              <CorrectionLink book={book.slug} section={section.slug} lang={lang} labels={d.correction} />
            </div>
          </header>

          <div className="prose-ur mt-4">
            {laid.map(({ block, mode, showLabel }) => (
              <BlockView key={block.id} block={block} mode={mode} showLabel={showLabel} quotationLabel={quotationLabel} lang={lang} labels={labels} />
            ))}
            {laid.length === 0 && children.length === 0 && <p className="text-muted">{d.emptySection}</p>}
          </div>

          {children.length > 0 && (
            <nav aria-label={d.chapterIssues} className="mt-8 rounded-lg border border-rule p-4">
              <p className="font-bold">{d.chapterIssues}</p>
              <ol className="mt-2 list-decimal space-y-1 pe-6 ps-6">
                {children.map((c) => (
                  <li key={c.slug}><Link className="hover:text-accent" href={link(c.slug)}>{sectionTitle(c, lang)}</Link></li>
                ))}
              </ol>
            </nav>
          )}

          <nav aria-label={`${d.prev} / ${d.next}`} className="mt-10 grid gap-4 sm:grid-cols-2">
            {prevOk ? (
              <Link href={link(prevOk.slug)} className="rounded-lg border border-rule p-4 hover:border-accent">
                <span className="text-sm text-muted">{d.prev}</span>
                <span className="block">{sectionTitle(prevOk, lang)}</span>
              </Link>
            ) : <span />}
            {nextOk && (
              <Link href={link(nextOk.slug)} className="rounded-lg border border-rule p-4 text-end hover:border-accent">
                <span className="text-sm text-muted">{d.next}</span>
                <span className="block">{sectionTitle(nextOk, lang)}</span>
              </Link>
            )}
          </nav>

          <div data-pagefind-body hidden>
            <span data-pagefind-meta="title">{title}</span>
            <span data-pagefind-meta="book">{bookTitle(book, lang)}</span>
            {searchText}
          </div>
        </article>
      </div>
    </div>
  );
}
