import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBook, sectionTitle } from "@/lib/api";
import { href, isLang, LANGS } from "@/lib/i18n";
import { SHORT_BOOK, shortNumbers } from "@/lib/short";

/** /[lang]/m/[k]/ → the main book's «(k)» chapter (lib/short.ts). A static page that forwards at once. */
export async function generateStaticParams() {
  const book = await getBook(SHORT_BOOK);
  const ks = [...shortNumbers(book).values()];
  return LANGS.flatMap((lang) => ks.map((k) => ({ lang, n: String(k) })));
}

async function target(lang: string, n: string) {
  if (!isLang(lang)) return null;
  const book = await getBook(SHORT_BOOK);
  const slug = [...shortNumbers(book)].find(([, k]) => String(k) === n)?.[0];
  const section = slug && book.sections.find((s) => s.slug === slug);
  return section ? { url: href(lang, `/books/${book.slug}/${section.slug}/`), title: sectionTitle(section, lang) } : null;
}

export async function generateMetadata({ params }: PageProps<"/[lang]/m/[n]">): Promise<Metadata> {
  const { lang, n } = await params;
  const to = await target(lang, n);
  return to ? { title: to.title, robots: { index: false }, alternates: { canonical: to.url } } : {};
}

export default async function Short({ params }: PageProps<"/[lang]/m/[n]">) {
  const { lang, n } = await params;
  const to = await target(lang, n);
  if (!to) notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center">
      <meta httpEquiv="refresh" content={`0; url=${to.url}`} />
      <a href={to.url} className="text-xl text-accent hover:underline">{to.title}</a>
    </div>
  );
}
