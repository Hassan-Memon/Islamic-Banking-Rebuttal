import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { SearchResults } from "@/components/SearchResults";
import { href, isLang, t } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/search">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const d = t(lang);
  return {
    title: d.searchTitle,
    description: d.searchDescription,
    alternates: { canonical: href(lang, "/search/") },
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ params }: PageProps<"/[lang]/search">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = t(lang);
  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Breadcrumb label={d.breadcrumb} items={[{ href: href(lang), label: d.nav.home }, { label: d.searchTitle }]} />
      <h1 className="mt-6 text-3xl font-bold text-accent">{d.searchTitle}</h1>
      <Suspense fallback={<div className="mt-6 h-[5.25rem]" aria-hidden="true" />}>
        <SearchResults lang={lang} />
      </Suspense>
    </div>
  );
}
