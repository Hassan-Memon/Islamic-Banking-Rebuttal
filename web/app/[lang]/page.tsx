import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCard } from "@/components/BookCard";
import { QuestionCard } from "@/components/QuestionCard";
import { SearchBox } from "@/components/SearchBox";
import { getBooksIn } from "@/lib/api";
import { href, isLang, LANGS, t } from "@/lib/i18n";
import { m } from "@/lib/i18n-modes";
import { HOME_QUESTIONS, resolveQuestions } from "@/lib/questions";
import { openGraph, websiteLd } from "@/lib/seo";

const FEATURE_PATH = { books: "/books/", search: "/search/", method: "/about/", adab: "/about/" } as const;

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const d = t(lang);
  return {
    openGraph: openGraph(lang, "/", { type: "website", images: [{ url: "/og.png", width: 1200, height: 630, alt: d.siteName }] }),
    alternates: {
      canonical: href(lang),
      languages: { ...Object.fromEntries(LANGS.map((l) => [l, href(l)])), "x-default": href("ur") },
    },
  };
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = t(lang);
  const books = await getBooksIn(lang);
  const dm = m(lang);
  const questions = await resolveQuestions(lang, HOME_QUESTIONS);
  const jsonLd = { "@context": "https://schema.org", ...websiteLd(lang) };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="relative overflow-hidden border-b border-rule bg-paper-2">
        <svg className="pointer-events-none absolute inset-0 h-full w-full text-accent opacity-[0.06]" aria-hidden="true">
          <defs>
            <pattern id="geo" width="56" height="56" patternUnits="userSpaceOnUse">
              <path d="M28 0l8 20 20 8-20 8-8 20-8-20-20-8 20-8z" fill="none" stroke="currentColor" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#geo)" />
        </svg>
        {/* Height reserved at its loaded size: the Nastaliq heading font wraps differently from the fallback. */}
        <div className="relative mx-auto min-h-[507px] max-w-4xl px-4 py-14 text-center md:min-h-[483px] md:py-20">
          <h1 className="text-3xl font-bold text-accent md:text-5xl">{d.siteName}</h1>
          <p className="mx-auto mt-4 min-h-[4.5em] max-w-2xl text-ink-soft">{d.tagline}</p>
          <div className="mx-auto mt-8 max-w-2xl">
            <SearchBox action={href(lang, "/search/")} placeholder={d.searchPlaceholder} button={d.searchButton} />
          </div>
          <ul className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
            {d.chips.map((c) => (
              <li key={c}>
                <Link href={`${href(lang, "/search/")}?q=${encodeURIComponent(c)}`} className="rounded-full border border-rule bg-paper px-3 leading-8 hover:border-accent hover:text-accent">
                  {c}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Question first: a reader comes with «کیا یہ جائز ہے؟», not with a book's chapter list. */}
      <section aria-labelledby="home-questions" className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="home-questions" className="text-2xl font-bold">{dm.qTitle}</h2>
          <Link href={href(lang, "/sawalat/")} className="text-accent hover:underline">{dm.qAll} ←</Link>
        </div>
        <p className="mt-1 text-sm text-muted">{dm.qIntro}</p>
        <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {questions.map((x) => <QuestionCard key={x.key} item={x} lang={lang} compact />)}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <h2 className="text-2xl font-bold">{d.booksHeading}</h2>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((b) => <BookCard key={b.slug} book={b} lang={lang} />)}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-2xl font-bold">{d.whatsHere}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {d.features.map((f) => (
            <Link key={f.key} href={href(lang, FEATURE_PATH[f.key])} className="rounded-xl border border-rule p-5 hover:border-accent">
              <p className="font-bold text-accent">{f.title}</p>
              <p className="mt-1 text-sm text-ink-soft">{f.text}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
