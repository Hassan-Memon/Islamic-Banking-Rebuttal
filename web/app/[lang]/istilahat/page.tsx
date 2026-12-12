import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { type BookExport, bookTitle, getBooksIn, readableSections, type Section, sectionHasLang, sectionTitle } from "@/lib/api";
import { digits, href, isLang, LANGS, t, type Lang } from "@/lib/i18n";
import { m } from "@/lib/i18n-modes";
import { normalizeForSearch } from "@/lib/normalize";
import { SITE } from "@/lib/site";
import { strip } from "@/lib/text";
import { excerpt } from "@/lib/units";

const SHOW = 6;

type Term = { book: BookExport; term: Section; mentions: { book: BookExport; s: Section }[] };

/** No text of its own: a heading over the terms after it, not a term. */
const isGroup = (s: Section) => !s.blocks.some((b) => b.role !== "heading" && strip(b.text_ur).trim());

/** Terms in runs: each run under the heading before it (none for the first run, or a new book). */
function segments(terms: Term[]) {
  const out: { head?: Term; items: Term[] }[] = [];
  for (const t of terms) {
    const last = out.at(-1);
    if (isGroup(t.term)) out.push({ head: t, items: [] });
    else if (!last || (last.items[0] ?? last.head)!.book !== t.book) out.push({ items: [t] });
    else last.items.push(t);
  }
  return out;
}

/**
 * Terms are the glossary entries of the primer books (the author's definitions). "Discussed in"
 * lists other sections whose text contains the term's name, after the same letter folding as search.
 */
function collect(books: BookExport[], lang: Lang): Term[] {
  const all = books.flatMap((book) => readableSections(book).map((s) => ({
    book, s, text: normalizeForSearch(`${s.title_ur} ${s.blocks.map((b) => strip(b.text_ur)).join(" ")}`),
  })));
  return books.flatMap((book) =>
    readableSections(book)
      .filter((s) => s.template === "term" && sectionHasLang(s, lang))
      .map((term) => {
        const needle = normalizeForSearch(term.title_ur.replace(/[:：''"]/g, "").trim());
        const mentions = needle.length < 3 ? [] : all
          .filter((x) => x.s.slug !== term.slug && x.s.template !== "term" && x.text.includes(needle) && sectionHasLang(x.s, lang))
          .map(({ book, s }) => ({ book, s }));
        return { book, term, mentions };
      }),
  );
}

export async function generateMetadata({ params }: PageProps<"/[lang]/istilahat">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const d = m(lang);
  return {
    title: d.termsTitle,
    description: d.termsIntro,
    alternates: { canonical: href(lang, "/istilahat/"), languages: Object.fromEntries(LANGS.map((l) => [l, href(l, "/istilahat/")])) },
  };
}

export default async function TermsPage({ params }: PageProps<"/[lang]/istilahat">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = t(lang);
  const dm = m(lang);
  const terms = collect(await getBooksIn(lang), lang);
  const link = (b: BookExport, slug: string) => href(lang, `/books/${b.slug}/${slug}/`);
  const url = `${SITE.url}${href(lang, "/istilahat/")}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: dm.termsTitle,
    url,
    hasDefinedTerm: terms.filter(({ term }) => !isGroup(term)).map(({ book, term }) => ({
      "@type": "DefinedTerm",
      name: sectionTitle(term, lang),
      description: lang === "ur" ? excerpt(term, 300) : undefined,
      url: `${SITE.url}${link(book, term.slug)}`,
      inDefinedTermSet: url,
    })),
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Breadcrumb label={d.breadcrumb} items={[{ href: href(lang), label: d.nav.home }, { label: dm.termsTitle }]} />
      <h1 className="mt-6 text-3xl font-bold text-accent">{dm.termsTitle}</h1>
      <p className="mt-2 text-ink-soft">{dm.termsIntro}</p>
      {terms.length === 0 && (
        <p className="notice mt-6">
          {d.emptySection} <Link prefetch={false} className="text-accent underline" href={href("ur", "/istilahat/")}>اردو</Link>
        </p>
      )}
      <nav aria-label={dm.allTerms} className="strip mt-6">
        {terms.map(({ term }) => <a key={term.slug} href={`#${term.slug}`}>{sectionTitle(term, lang)}</a>)}
      </nav>
      {segments(terms).map(({ head, items }) => (
        <section key={head?.term.slug ?? items[0]?.term.slug} aria-labelledby={head ? head.term.slug : undefined} className="mt-8">
          {/* A term heading with no text of its own («بعض اہم عقودِ معاوضہ کی تعریفات») heads the terms after it. */}
          {head && <h2 id={head.term.slug} className="mb-3 border-b border-rule pb-1 text-lg font-bold text-ink-soft">{sectionTitle(head.term, lang)}</h2>}
          <dl className="grid gap-4 md:grid-cols-2">
            {items.map(({ book, term, mentions }) => (
              <div key={term.slug} id={term.slug} className="card p-5">
                <dt className="text-xl font-bold">
                  <Link prefetch={false} href={link(book, term.slug)} className="text-accent hover:underline">{sectionTitle(term, lang)}</Link>
                </dt>
                {lang === "ur" && <dd className="mt-1 text-ink-soft">{excerpt(term, 260)}</dd>}
                <dd className="mt-1 text-xs text-muted">{bookTitle(book, lang)}</dd>
                {mentions.length > 0 && (
                  <dd className="mt-3 border-t border-rule pt-2 text-sm">
                    <span className="font-bold">{dm.mentionedIn} ({digits(mentions.length, lang)}): </span>
                    <ul className="mt-1 space-y-0.5">
                      {mentions.slice(0, SHOW).map(({ book: b, s }) => (
                        <li key={`${b.slug}/${s.slug}`}>
                          <Link prefetch={false} className="text-ink-soft hover:text-accent" href={link(b, s.slug)}>{sectionTitle(s, lang)}</Link>
                          <span className="text-xs text-muted"> · {bookTitle(b, lang)}</span>
                        </li>
                      ))}
                    </ul>
                    {mentions.length > SHOW && (
                      <Link prefetch={false} className="mt-1 inline-block text-accent" href={`${href(lang, "/search/")}?q=${encodeURIComponent(sectionTitle(term, lang))}`}>
                        + {digits(mentions.length - SHOW, lang)} →
                      </Link>
                    )}
                  </dd>
                )}
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
