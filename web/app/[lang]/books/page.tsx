import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookCard } from "@/components/BookCard";
import { Breadcrumb } from "@/components/Breadcrumb";
import { getBooksIn } from "@/lib/api";
import { href, isLang, LANGS, t } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/books">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const d = t(lang);
  return {
    title: d.libraryTitle,
    description: d.libraryDescription,
    alternates: { canonical: href(lang, "/books/"), languages: Object.fromEntries(LANGS.map((l) => [l, href(l, "/books/")])) },
  };
}

export default async function BooksPage({ params }: PageProps<"/[lang]/books">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = t(lang);
  const books = await getBooksIn(lang);
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Breadcrumb label={d.breadcrumb} items={[{ href: href(lang), label: d.nav.home }, { label: d.libraryTitle }]} />
      <h1 className="mt-6 text-3xl font-bold text-accent">{d.libraryTitle}</h1>
      <p className="mt-2 text-ink-soft">{d.libraryIntro}</p>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {books.map((b) => <BookCard key={b.slug} book={b} lang={lang} />)}
      </div>
    </div>
  );
}
