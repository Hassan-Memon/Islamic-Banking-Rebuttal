"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { DICT, type Lang } from "@/lib/i18n";
import { normalizeForSearch } from "@/lib/normalize";
import { SearchBox } from "./SearchBox";

type Hit = { url: string; title: string; book: string; excerpt: string };
type Pagefind = {
  search: (q: string) => Promise<{ results: { data: () => Promise<{ url: string; excerpt: string; meta: Record<string, string> }> }[] }>;
};

let pagefindPromise: Promise<Pagefind | null> | null = null;

/**
 * The index is generated after `next build` (npm run build), so it is absent in `next dev`.
 * Pagefind keeps one index per page language (<html lang>) and searches the current page's one.
 */
function loadPagefind(): Promise<Pagefind | null> {
  // Runtime import of a file that only exists in the built site; hidden from the bundler on purpose.
  const runtimeImport = new Function("p", "return import(p)") as (p: string) => Promise<Pagefind>;
  pagefindPromise ??= runtimeImport("/pagefind/pagefind.js").catch(() => null);
  return pagefindPromise;
}

export function SearchResults({ lang }: { lang: Lang }) {
  const d = DICT[lang];
  const q = useSearchParams().get("q") ?? "";
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!q.trim()) return;
    let cancelled = false;
    (async () => {
      const pf = await loadPagefind();
      if (!pf) return setUnavailable(true);
      // Urdu and Arabic pages are indexed in normalised form (lib/normalize.ts); so is the query.
      const res = await pf.search(lang === "en" ? q : normalizeForSearch(q, lang));
      const data = await Promise.all(res.results.slice(0, 30).map((r) => r.data()));
      if (!cancelled) {
        setHits(data.map((x) => ({ url: x.url, title: x.meta.title, book: x.meta.book, excerpt: x.excerpt })));
      }
    })();
    return () => { cancelled = true; };
  }, [q, lang]);

  return (
    <div className="mt-6">
      <SearchBox key={q} action={`/${lang}/search/`} placeholder={d.searchPlaceholder} button={d.searchButton} initial={q} autoFocus={!q} />
      {unavailable && <p className="mt-6 text-muted">{d.searchUnavailable}</p>}
      {q && hits && <p className="mt-6 text-sm text-muted">{d.results(q, hits.length)}</p>}
      <ol className="mt-4 space-y-4">
        {hits?.map((h) => (
          <li key={h.url} className="rounded-xl border border-rule p-4 hover:border-accent">
            <Link href={h.url} className="block">
              <span className="block font-bold text-accent">{h.title}</span>
              <span className="block text-xs text-muted">{h.book}</span>
              {/* Excerpt HTML is produced by Pagefind from our own indexed text; it only adds <mark>. */}
              <span className="mt-2 block text-sm text-ink-soft [&_mark]:bg-accent-soft [&_mark]:text-ink" dangerouslySetInnerHTML={{ __html: h.excerpt }} />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
