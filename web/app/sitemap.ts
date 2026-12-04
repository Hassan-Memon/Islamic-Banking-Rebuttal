import type { MetadataRoute } from "next";
import { getBook, getBooks, readableSections, sectionHasLang } from "@/lib/api";
import { href, LANGS, type Lang } from "@/lib/i18n";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

/** Every page in every language it exists in, each entry listing its language alternates (hreflang). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const books = await Promise.all((await getBooks()).map((b) => getBook(b.slug)));
  const entries: MetadataRoute.Sitemap = [];

  function add(path: string, langs: Lang[], priority: number) {
    const languages = Object.fromEntries(langs.map((l) => [l, `${SITE.url}${href(l, path)}`]));
    for (const l of langs) entries.push({ url: `${SITE.url}${href(l, path)}`, priority, alternates: { languages } });
  }

  add("/", [...LANGS], 1);
  add("/books/", [...LANGS], 0.8);
  add("/about/", [...LANGS], 0.5);
  for (const b of books) {
    add(`/books/${b.slug}/`, b.languages, 0.9);
    for (const s of readableSections(b)) {
      const langs = b.languages.filter((l) => sectionHasLang(s, l));
      add(`/books/${b.slug}/${s.slug}/`, langs, s.kind === "issue" ? 0.7 : 0.5);
    }
  }
  return entries;
}
