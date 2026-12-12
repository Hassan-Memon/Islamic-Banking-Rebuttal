"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { SectionTemplate } from "@/lib/api";
import { DICT, digits, type Lang } from "@/lib/i18n";
import { MODES } from "@/lib/i18n-modes";
import { normalizeForSearch } from "@/lib/normalize";
import { SearchBox } from "./SearchBox";

type Hit = { url: string; title: string; book: string; type: string; excerpt: string };
type PagefindResult = { data: () => Promise<{ url: string; excerpt: string; meta: Record<string, string> }> };
type Pagefind = {
  search: (q: string, opts?: { filters?: Record<string, string> }) => Promise<{ results: PagefindResult[] }>;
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

const MAX = 60;

/**
 * People come here with a مسئلہ or a term, not a fragment of a narration. So results are grouped
 * by book, each hit carries its section type (وجہ، قانون، تبصرہ…), and a chip row narrows to one book.
 */
type Counters = { plausible?: (e: string, o?: { props: Record<string, string> }) => void; umami?: { track: (e: string, d?: Record<string, string>) => void } };
function noResult(q: string, lang: string) {
  const w = window as unknown as Counters;
  w.plausible?.("Search without results", { props: { q, lang } });
  w.umami?.track("search-without-results", { q, lang });
}

export function SearchResults({ lang }: { lang: Lang }) {
  const d = DICT[lang];
  const dm = MODES[lang];
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const [book, setBook] = useState<string | null>(null);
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
      const data = await Promise.all(res.results.slice(0, MAX).map((r) => r.data()));
      // What readers ask that the books do not answer: counted by the site's analytics, if it has any.
      if (!cancelled && res.results.length === 0) noResult(q, lang);
      if (!cancelled) {
        setHits(data.map((x) => ({ url: x.url, title: x.meta.title, book: x.meta.book, type: x.meta.type ?? "", excerpt: x.excerpt })));
        setBook(null);
      }
    })();
    return () => { cancelled = true; };
  }, [q, lang]);

  const books = hits ? [...new Map(hits.map((h) => [h.book, hits.filter((x) => x.book === h.book).length])).entries()] : [];
  const shown = hits?.filter((h) => !book || h.book === book) ?? [];
  const grouped = books.filter(([b]) => !book || b === book).map(([b]) => ({ b, items: shown.filter((h) => h.book === b) }));
  const chip = "rounded-full border px-3 leading-8 text-sm";

  return (
    <div className="mt-6">
      <SearchBox key={q} action={`/${lang}/search/`} placeholder={d.searchPlaceholder} button={d.searchButton} initial={q} autoFocus={!q} />
      {!q && <p className="mt-3 text-xs text-muted pointer-coarse:hidden">{dm.shortcut.split("/")[0]}<kbd>/</kbd>{dm.shortcut.split("/")[1]}</p>}
      {unavailable && <p className="mt-6 text-muted">{d.searchUnavailable}</p>}
      {q && hits && <p className="mt-6 text-sm text-muted" aria-live="polite">{d.results(q, hits.length)}</p>}
      {q && hits?.length === 0 && (
        <p className="mt-3 text-sm">
          <a href={`/${lang}/sawalat/`} className="text-accent hover:underline">{dm.qTitle}</a>
          {" · "}
          <a href={`/${lang}/masail/`} className="text-accent hover:underline">{dm.masailTitle}</a>
        </p>
      )}

      {books.length > 1 && (
        <div role="group" aria-label={dm.filterBook} className="mt-3 flex flex-wrap gap-2">
          <button type="button" aria-pressed={!book} onClick={() => setBook(null)}
            className={`${chip} ${!book ? "border-accent bg-accent text-paper" : "border-rule hover:border-accent"}`}>
            {dm.allBooks} · {digits(hits!.length, lang)}
          </button>
          {books.map(([b, n]) => (
            <button key={b} type="button" aria-pressed={book === b} onClick={() => setBook(b)}
              className={`${chip} ${book === b ? "border-accent bg-accent text-paper" : "border-rule hover:border-accent"}`}>
              {b} · {digits(n, lang)}
            </button>
          ))}
        </div>
      )}

      {grouped.map(({ b, items }) => (
        <section key={b} className="mt-8" aria-label={b}>
          <h2 className="border-b border-rule pb-1 font-bold text-ink-soft">{b} <span className="text-xs text-muted">({dm.inBook(digits(items.length, lang))})</span></h2>
          <ol className="mt-3 space-y-3">
            {items.map((h) => (
              <li key={h.url}>
                <Link prefetch={false} href={h.url} className="card block p-4">
                  <span className="flex flex-wrap items-center gap-2">
                    {h.type && dm.tpl[h.type as SectionTemplate] && <span className="tpl-chip" data-tpl={h.type}>{dm.tpl[h.type as SectionTemplate]}</span>}
                    <span className="font-bold text-accent">{h.title}</span>
                  </span>
                  {/* Excerpt HTML is produced by Pagefind from our own indexed text; it only adds <mark>. */}
                  <span className="mt-2 block text-sm text-ink-soft [&_mark]:rounded [&_mark]:bg-accent-soft [&_mark]:px-0.5 [&_mark]:text-ink" dangerouslySetInnerHTML={{ __html: h.excerpt }} />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
