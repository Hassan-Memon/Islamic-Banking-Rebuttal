import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlockView, layoutBlocks } from "@/components/BlockView";
import { Breadcrumb } from "@/components/Breadcrumb";
import { CopyHandler } from "@/components/CopyHandler";
import { CorrectionLink } from "@/components/CorrectionLink";
import { AlternateLinks } from "@/components/LanguageMenu";
import { DisplayToggle } from "@/components/TranslationToggle";
import { ViewToggle } from "@/components/ViewToggle";
import { GlossaryCards, PartOf, partHref, partLabel, PrimerUnitBody, TplChip } from "@/components/ModeViews";
import { MarkRead } from "@/components/Progress";
import { ContinuousReader } from "@/components/ContinuousReader";
import { SideIndex, TocSummary } from "@/components/SideIndex";
import { loadPart, PartPage, partMetadata, partSlugs } from "@/components/PartPage";
import { Figure, type ItemLink } from "@/components/figures/Figures";
import { withFigures } from "@/lib/figures";
import { shortNumbers, shortPath } from "@/lib/short";
import { ShareButton } from "@/components/ShareButton";
import { GlossaryTerms } from "@/components/GlossaryTerms";
import { glossaryTerms } from "@/lib/glossary";
import { numberedIssues, withoutNumber } from "@/lib/toc-core";
import { bookToc } from "@/lib/toc";
import { bookParts, partOf, primerUnit } from "@/lib/units";
import { m } from "@/lib/i18n-modes";
import {
  bookTitle, getBook, getBooksIn, neighbours, personName, readableSections, reviewedTitle, sectionHasLang,
  sectionTitle, translationOf,
} from "@/lib/api";
import { digits, href, isLang, LANGS, t, type Lang } from "@/lib/i18n";
import { normalizeForSearch } from "@/lib/normalize";
import { ogImage } from "@/lib/og";
import { bookRef, openGraph } from "@/lib/seo";
import { REVIEWED_TITLE } from "@/lib/quotes";
import { SITE } from "@/lib/site";
import { isLongArabic, strip } from "@/lib/text";

type Params = { lang: string; book: string; section: string };

export async function generateStaticParams({ params }: { params: { lang: string } }) {
  if (!isLang(params.lang)) return [];
  const lang = params.lang;
  const books = await getBooksIn(lang);
  return books.flatMap((b) => [
    ...readableSections(b).filter((s) => sectionHasLang(s, lang)).map((s) => ({ book: b.slug, section: s.slug })),
    ...partSlugs(b, lang).map((slug) => ({ book: b.slug, section: slug })),
  ]);
}

/** A part page (چار مسائل: /books/<book>/masala-<n>/) instead of a section, if the slug names one. */
async function maybePart(params: Promise<Params>) {
  const { lang, book: bookSlug, section } = await params;
  if (!isLang(lang) || !section.startsWith("masala-")) return null;
  const book = await getBook(bookSlug).catch(() => null);
  return book && book.languages.includes(lang) ? loadPart(book, lang, section) : null;
}

async function load(params: Promise<Params>) {
  const { lang, book: bookSlug, section: sectionSlug } = await params;
  if (!isLang(lang)) notFound();
  const book = await getBook(bookSlug).catch(() => null);
  const section = book ? readableSections(book).find((s) => s.slug === sectionSlug) : undefined;
  if (!book || !section || !book.languages.includes(lang) || !sectionHasLang(section, lang)) notFound();
  const path = `/books/${book.slug}/${section.slug}/`;
  const langs = LANGS.filter((l) => book.languages.includes(l) && sectionHasLang(section, l));
  // Primer: a وجہ's page carries its whole unit; a member page points search engines to it.
  const unit = book.reading_mode === "primer" ? primerUnit(book, section.slug) : null;
  const memberOf = unit && unit.lead.slug !== section.slug ? unit : null;
  return { lang: lang as Lang, book, section, path, langs, unit, memberOf };
}

/** Plain text of a block in the page language (for descriptions and the search index). */
function blockText(lang: Lang, b: { role: string; text_ur: string; translations: { lang: string; text: string; cite: string }[] }) {
  if (lang === "ur") return `${b.text_ur}`;
  const tr = b.translations.find((x) => x.lang === lang);
  if (b.role === "arabic") return `${b.text_ur} ${tr?.text ?? ""}`;
  return tr?.text || "";
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const part = await maybePart(params);
  if (part) return partMetadata(part);
  const { lang, book, section, path, langs, memberOf } = await load(params);
  const first = section.blocks.find((b) => b.role !== "arabic" && b.role !== "heading");
  const description = strip(first ? blockText(lang, first) : "") || bookTitle(book, lang);
  const title = sectionTitle(section, lang);
  return {
    // «section — book | site»: drop « — book» when the book is the site (the main book), not to say it twice.
    title: t(lang).siteName.startsWith(bookTitle(book, lang))
      ? (lang === "ur" && section.question_ur ? section.question_ur : title)
      : `${lang === "ur" && section.question_ur ? section.question_ur : title} — ${bookTitle(book, lang)}`,
    description: description.slice(0, 155),
    ...(memberOf ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: href(lang, memberOf ? `/books/${book.slug}/${memberOf.lead.slug}/` : path),
      languages: { ...Object.fromEntries(langs.map((l) => [l, href(l, path)])), "x-default": href("ur", path) },
    },
    openGraph: openGraph(lang, memberOf ? `/books/${book.slug}/${memberOf.lead.slug}/` : path,
      { type: "article", title, images: [{ ...ogImage(book.slug, lang), alt: bookTitle(book, lang) }] }),
  };
}

const GLOSS_LABELS = { kicker: "اصطلاح", more: "اصطلاحات میں دیکھیں ←" };

export default async function SectionPage({ params }: { params: Promise<Params> }) {
  const part = await maybePart(params);
  if (part) return <PartPage {...part} />;
  const { lang, book, section, path, langs, unit, memberOf } = await load(params);
  const d = t(lang);
  const mode = book.reading_mode;
  const isLead = Boolean(unit && !memberOf);
  const terms = section.template === "glossary"
    ? book.sections.filter((s) => s.parent_slug === section.slug && s.template === "term")
    : [];
  // On a وجہ page the unit's members are already shown: "next" steps past them, and the list below leaves them out.
  const { prev } = neighbours(book, section.slug);
  const { next } = neighbours(book, isLead && unit ? (unit.members.at(-1)?.slug ?? section.slug) : section.slug);
  const parent = section.parent_slug ? book.sections.find((s) => s.slug === section.parent_slug) : undefined;
  const inUnit = new Set(isLead && unit ? unit.members.map((x) => x.slug) : []);
  const children = book.sections.filter((s) => s.parent_slug === section.slug && sectionHasLang(s, lang) && !inUnit.has(s.slug));
  const reviewed = reviewedTitle(book, lang);
  const quotationLabel = `${d.quotation} — «${reviewed ?? REVIEWED_TITLE[lang]}»`;
  const laid = layoutBlocks(section.blocks);
  const title = sectionTitle(section, lang);
  const url = `${SITE.url}${href(lang, path)}`;
  const short = shortNumbers(book).get(section.slug);
  const longArabic = section.blocks.some((b) => isLongArabic(b.text_ur, b.role === "arabic"));
  // Urdu pages: the primer's definitions, where a term first appears (not on the glossary's own pages).
  const gloss = lang === "ur" && section.template !== "glossary" && section.template !== "term" ? glossaryTerms(await getBooksIn("ur")) : [];
  // What a share or a printed page carries: the author's heading, the book and page, and a link.
  const pageRef = section.page_from ? `، ${d.page} ${digits(section.page_from, lang)}` : "";
  const shareText = `${title}\n— ${bookTitle(book, lang)}${lang === "en" ? pageRef.replace("، ", ", ") : pageRef}`;
  const shareUrl = href(lang, short ? shortPath(short) : path);
  const machine = lang !== "ur" && section.blocks.some((b) => translationOf(b, lang)?.status === "machine");
  const otherLangs = langs.filter((l) => l !== lang);
  const link = (slug: string) => href(lang, `/books/${book.slug}/${slug}/`);
  const figured = withFigures(book.slug, laid, lang);
  // A map of numbered reasons links each «(k)» to the chapter numbered the same (lib/toc-core.ts).
  const itemLinks = new Map<number, ItemLink>();
  if (figured.some((x) => x.kind === "figure" && x.figure === "reasons-map")) {
    const roots = book.sections.filter((x) => !x.parent_slug);
    for (const [slug, k] of numberedIssues(roots.map((x) => ({ slug: x.slug, title: x.title_ur })))) {
      const x = roots.find((r) => r.slug === slug)!;
      itemLinks.set(k, { href: link(slug), title: withoutNumber(sectionTitle(x, lang)) });
    }
  }
  // A book read one part at a time (چار مسائل): the outline is this part's alone, and its last
  // section leads to the next part's page instead of running on into it.
  const inPart = partOf(book, section.slug);
  const parts = inPart ? bookParts(book) : [];
  const partSlugs = inPart ? new Set(inPart.part.sections.map((s) => s.slug)) : null;
  const prevOk = prev && sectionHasLang(prev, lang) && (!partSlugs || partSlugs.has(prev.slug)) ? prev : null;
  const nextOk = next && sectionHasLang(next, lang) && (!partSlugs || partSlugs.has(next.slug)) ? next : null;
  const nextPart = inPart && !nextOk && next ? inPart.next : null;
  // The side index: the whole book, or this part alone for a book read one part at a time.
  const toc = { book: book.slug, lang, current: section.slug, items: bookToc(book, lang, inPart?.part.sections.map((s) => s.slug)),
    title: inPart ? partLabel(inPart.part, parts, lang) : d.contents };

  const crumbs = [
    { href: href(lang), label: d.nav.home },
    { href: href(lang, `/books/${book.slug}/`), label: bookTitle(book, lang) },
    ...(inPart ? [{ href: partHref(lang, book, inPart.part.n), label: partLabel(inPart.part, parts, lang) }] : []),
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
        isPartOf: bookRef(book, lang),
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
      {gloss.length > 0 && <GlossaryTerms terms={gloss} labels={GLOSS_LABELS} />}
      <Breadcrumb items={crumbs} label={d.breadcrumb} />

      <div className="mt-4 grid gap-10 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <SideIndex {...toc} />

        <article className="min-w-0" id="reader" data-slug={section.slug}>
          {/* data-chunk: what continuous reading copies from this page into the one being read (components/ContinuousReader.tsx). */}
          <div data-chunk="" data-slug={section.slug} data-parent={section.parent_slug ?? ""} data-href={href(lang, path)}>
          <header className="border-b border-rule pb-4">
            {lang === "ur" && section.question_ur && <p className="text-accent">{section.question_ur}</p>}
            {section.template && <TplChip tpl={section.template} lang={lang} />}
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
            {memberOf && <PartOf unit={memberOf} book={book} lang={lang} />}
            <div className="mt-3 lg:hidden" data-page-only=""><TocSummary {...toc} /></div>
            <div className="mt-3 flex flex-wrap items-center gap-3" data-page-only="">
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
              {longArabic && (
                <DisplayToggle
                  name="arabic"
                  label={d.arabicQuotes.label}
                  options={[{ value: "off", label: d.arabicQuotes.full }, { value: "short", label: d.arabicQuotes.short }]}
                />
              )}
              <CorrectionLink book={book.slug} section={section.slug} lang={lang} labels={d.correction} />
              <ShareButton text={shareText} url={shareUrl} labels={d.share} />
            </div>
          </header>

          <div className="prose-ur mt-4">
            {/* Explanatory figures (lib/figures.ts); the number figures are Urdu only, the list figures any language. */}
            {figured.map((item) =>
              item.kind === "figure"
                ? <Figure key={item.key} kind={item.figure} folded={item.folded} lang={lang} links={itemLinks} />
                : <BlockView key={item.block.id} block={item.block} mode={item.mode} showLabel={item.showLabel} origin={item.origin} quotationLabel={quotationLabel} lang={lang} labels={labels} />,
            )}
            {isLead && unit && <PrimerUnitBody unit={unit} book={book} lang={lang} labels={labels} quotationLabel={quotationLabel} />}
            {terms.length > 0 && <GlossaryCards book={book} terms={terms} lang={lang} />}
            {laid.length === 0 && children.length === 0 && <p className="text-muted">{d.emptySection}</p>}
          </div>
          <p className="print-only mt-6 border-t border-rule pt-2 text-sm" data-page-only="">
            {d.share.source}: {title} — {bookTitle(book, lang)}{pageRef} · <bdi dir="ltr">{`${SITE.url}${shareUrl}`.replace(/^https?:\/\//, "")}</bdi>
          </p>
          {mode === "primer" && <MarkRead book={book.slug} slugs={unit && isLead ? [section.slug, ...unit.members.map((x) => x.slug)] : [section.slug]} />}

          {children.length > 0 && terms.length === 0 && (
            <nav aria-label={d.chapterIssues} className="chapter-list mt-8 rounded-lg border border-rule p-4">
              <p className="font-bold">{d.chapterIssues}</p>
              <ol className="mt-2 list-decimal space-y-1 pe-6 ps-6">
                {children.map((c) => (
                  <li key={c.slug}><Link prefetch={false} className="hover:text-accent" href={link(c.slug)}>{sectionTitle(c, lang)}</Link></li>
                ))}
              </ol>
            </nav>
          )}

          </div>
          <div id="continuation" />
          <div id="continuation-end" aria-hidden="true" />
          <ContinuousReader nextLabel={nextOk ? `${d.next}: ${sectionTitle(nextOk, lang)}` : d.next} />

          <nav aria-label={`${d.prev} / ${d.next}`} className="mt-10 grid gap-4 sm:grid-cols-2" data-pager="">
            {prevOk ? (
              <Link href={link(prevOk.slug)} className="rounded-lg border border-rule p-4 hover:border-accent">
                <span className="text-sm text-muted">{d.prev}</span>
                <span className="block">{sectionTitle(prevOk, lang)}</span>
              </Link>
            ) : inPart ? (
              <Link href={partHref(lang, book, inPart.part.n)} className="rounded-lg border border-rule p-4 hover:border-accent">
                <span className="text-sm text-muted">{m(lang).partContents}</span>
                <span className="block">{partLabel(inPart.part, parts, lang)}</span>
              </Link>
            ) : <span />}
            {nextPart && (
              <Link href={partHref(lang, book, nextPart.n)} className="rounded-lg border border-accent p-4 text-end hover:bg-accent-soft">
                <span className="text-sm text-muted">{m(lang).nextPart}</span>
                <span className="block font-bold text-accent">{partLabel(nextPart, parts, lang)}</span>
              </Link>
            )}
            {nextOk && (
              <Link href={link(nextOk.slug)} data-next="" className="rounded-lg border border-rule p-4 text-end hover:border-accent">
                <span className="text-sm text-muted">{d.next}</span>
                <span className="block">{sectionTitle(nextOk, lang)}</span>
              </Link>
            )}
          </nav>

          <div data-pagefind-body hidden>
            {/* Attribute form: metadata stays out of the indexed text and the result excerpts. */}
            <span data-pagefind-meta={`title:${title}`} />
            <span data-pagefind-meta={`book:${bookTitle(book, lang)}`} data-pagefind-filter={`book:${bookTitle(book, lang)}`} />
            {section.template && <span data-pagefind-meta={`type:${section.template}`} />}
            {searchText}
          </div>
        </article>
      </div>
    </div>
  );
}
