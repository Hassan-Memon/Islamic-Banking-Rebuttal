import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { TplChip } from "@/components/ModeViews";
import { bookTitle, type BookExport, getBooksIn, readableSections, type Section, sectionHasLang, sectionTitle } from "@/lib/api";
import { digits, href, isLang, LANGS, t, type Lang } from "@/lib/i18n";
import { m } from "@/lib/i18n-modes";
import { SITE } from "@/lib/site";

/** The sections a reader looks an issue up by, per reading mode. */
const KEY_TEMPLATES: Record<BookExport["reading_mode"], Section["template"][]> = {
  review: ["objection", "ruling", "comment"],
  primer: ["reason", "glossary", "objection"],
  dossier: ["contract", "violation", "scenario"],
};

function isKey(book: BookExport, s: Section) {
  if (s.template === "endorsement") return false;
  return KEY_TEMPLATES[book.reading_mode].includes(s.template) || (book.reading_mode === "review" && s.kind === "issue");
}

/** Key sections grouped under the root chapter they fall in (reading order; see lib/units.ts). */
function groups(book: BookExport, lang: Lang) {
  const out: { root: Section; items: Section[] }[] = [];
  for (const s of readableSections(book)) {
    if (!sectionHasLang(s, lang)) continue;
    if (!s.parent_slug) out.push({ root: s, items: [] });
    else if (out.length && isKey(book, s)) out.at(-1)!.items.push(s);
  }
  // A تقریظ is an endorsement of the book, not a مسئلہ (its sub-heading is the scholar's name).
  return out.filter((g) => g.root.template !== "endorsement" && (g.items.length > 0 || isKey(book, g.root)));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/masail">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const d = m(lang);
  return {
    title: d.masailTitle,
    description: d.masailIntro,
    alternates: { canonical: href(lang, "/masail/"), languages: Object.fromEntries(LANGS.map((l) => [l, href(l, "/masail/")])) },
  };
}

export default async function MasailPage({ params }: PageProps<"/[lang]/masail">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = t(lang);
  const dm = m(lang);
  const books = await getBooksIn(lang);
  const link = (b: BookExport, slug: string) => href(lang, `/books/${b.slug}/${slug}/`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: dm.masailTitle,
    url: `${SITE.url}${href(lang, "/masail/")}`,
    itemListElement: books.map((b, i) => ({ "@type": "ListItem", position: i + 1, name: bookTitle(b, lang), url: `${SITE.url}${href(lang, `/books/${b.slug}/`)}` })),
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Breadcrumb label={d.breadcrumb} items={[{ href: href(lang), label: d.nav.home }, { label: dm.masailTitle }]} />
      <h1 className="mt-6 text-3xl font-bold text-accent">{dm.masailTitle}</h1>
      <p className="mt-2 text-ink-soft">{dm.masailIntro}</p>

      <nav aria-label={d.nav.books} className="strip mt-6">
        {books.map((b) => <a key={b.slug} href={`#${b.slug}`}>{bookTitle(b, lang)}</a>)}
      </nav>

      {books.map((b) => {
        const gs = groups(b, lang);
        if (!gs.length) return null;
        return (
          <section key={b.slug} id={b.slug} aria-labelledby={`h-${b.slug}`} className="mt-12">
            <h2 id={`h-${b.slug}`} className="border-b border-rule pb-2 text-2xl font-bold">
              <Link prefetch={false} href={href(lang, `/books/${b.slug}/`)} className="hover:text-accent">{bookTitle(b, lang)}</Link>
            </h2>
            <div className="mt-4 space-y-3">
              {gs.map(({ root, items }) => (
                <details key={root.slug} className="card p-4" open={items.length > 0 && items.length <= 8}>
                  <summary className="cursor-pointer">
                    <Link prefetch={false} href={link(b, root.slug)} className="font-bold hover:text-accent">{sectionTitle(root, lang)}</Link>
                    {" "}<TplChip tpl={root.template} lang={lang} />
                    {items.length > 0 && <span className="ms-2 text-xs text-muted">({digits(items.length, lang)})</span>}
                  </summary>
                  {items.length > 0 && (
                    <ol className="mt-3 space-y-1 border-s border-rule ps-4">
                      {items.map((s) => (
                        <li key={s.slug} className="flex flex-wrap items-center gap-2">
                          <TplChip tpl={s.template} lang={lang} />
                          <Link prefetch={false} href={link(b, s.slug)} className="text-ink-soft hover:text-accent">{sectionTitle(s, lang)}</Link>
                        </li>
                      ))}
                    </ol>
                  )}
                </details>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
