import { digits, href, META, t, type Lang } from "@/lib/i18n";
import { m } from "@/lib/i18n-modes";
import { countEntries, FILTER_MIN, scriptRuns, type TocItem } from "@/lib/toc-core";
import { SideIndexClient } from "./SideIndexClient";

/**
 * The side index of a reader page (فہرست), server-rendered so it works before JavaScript and is
 * crawlable. One list, two presentations (CSS, app/globals.css "Side index"):
 *  - ≥1024px: a sticky rail on the inline-start side with its own scroll area;
 *  - smaller: a bottom sheet opened from the summary row at the top of the text (<TocSummary>) or
 *    from a floating pill; it never sits at the end of the article.
 * Level 2 (the sections read under an entry) is open only under the entry being read.
 * Behaviour: components/SideIndexClient.tsx. Rows: lib/toc.ts, pure logic: lib/toc-core.ts.
 */
export function SideIndex({ book, lang, items, current, title }: {
  book: string; lang: Lang; items: TocItem[]; current: string; title: string;
}) {
  const d = t(lang);
  const count = countEntries(items);
  const rows = items.length + items.reduce((n, i) => n + i.children.length, 0);
  const link = (slug: string) => href(lang, `/books/${book}/${slug}/`);
  const toc = d.toc;
  const progressTpl = toc.progress(4242).replace(digits(4242, lang), "{n}");
  return (
    <>
      <aside id="toc" className="toc" data-toc="" data-book={book} data-current={current} data-tab="book" aria-label={title}>
        <div className="toc-bar">
          <span className="toc-handle" aria-hidden="true" />
          <div className="toc-bar-row">
            <div className="toc-tabs" role="tablist" aria-label={title}>
              <button type="button" role="tab" aria-selected="false" data-toc-tab="section">{toc.thisSection}</button>
              <button type="button" role="tab" aria-selected="true" data-toc-tab="book">{toc.wholeBook}</button>
            </div>
            <button type="button" className="toc-icon-btn" data-toc-step="-1" aria-label={toc.prev}><Arrow up /></button>
            <button type="button" className="toc-icon-btn" data-toc-step="1" aria-label={toc.next}><Arrow /></button>
            <button type="button" className="toc-icon-btn" data-toc-close="" aria-label={toc.close}><Close /></button>
          </div>
        </div>

        <div className="toc-head">
          <p className="toc-title">
            <ListIcon />
            <span>{title}</span>
            <span className="toc-count">{toc.count(count)}</span>
          </p>
          {count >= FILTER_MIN && (
            <div className="toc-filter">
              <SearchIcon />
              <input
                type="search" data-toc-filter="" placeholder={toc.filter} aria-label={toc.filter}
                enterKeyHint="search" autoComplete="off" spellCheck={false}
              />
            </div>
          )}
          {rows > 3 && (
            <div className="toc-progress" role="progressbar" aria-label={toc.progress(0)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
              <span />
            </div>
          )}
        </div>

        <nav className="toc-scroll" aria-label={title} data-toc-scroll="">
          <div className="toc-track">
            <span className="toc-marker" aria-hidden="true" />
            <ol className="toc-list" lang={lang} dir={META[lang].dir}>
              {items.map((it) => <Row key={it.slug} item={it} lang={lang} current={current} link={link} issues={d.issuesOpen} />)}
            </ol>
          </div>
          <p className="toc-empty" data-toc-empty="" hidden>
            {toc.noMatch} <button type="button" data-toc-clear="">{toc.clear}</button>
          </p>
        </nav>
      </aside>
      <div className="toc-backdrop" data-toc-backdrop="" hidden />
      <button type="button" className="toc-pill" data-toc-pill="" aria-controls="toc" aria-label={toc.open} hidden>
        <svg className="toc-ring" viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15" pathLength="100" />
          <circle cx="18" cy="18" r="15" pathLength="100" data-ring="" />
        </svg>
        <span className="toc-pill-label" data-toc-now="" />
      </button>
      <SideIndexClient
        labels={{ progress: progressTpl, open: toc.open, close: toc.close }}
        digitSet={lang === "en" ? "" : digits("0123456789", lang)}
      />
    </>
  );
}

/** The collapsed row at the top of the text below 1024px: title, count, the heading being read. */
export function TocSummary({ book, lang, items, current, title }: {
  book: string; lang: Lang; items: TocItem[]; current: string; title: string;
}) {
  const d = t(lang);
  const now = items.flatMap((i) => [i, ...i.children]).find((i) => i.slug === current);
  // Without JavaScript the row leads to the book page's full contents.
  return (
    <a href={`${href(lang, `/books/${book}/`)}#contents`} className="toc-summary" data-toc-summary="" aria-controls="toc">
      <ListIcon />
      <span className="toc-summary-text">
        <span className="toc-summary-title">{title} <span className="toc-count">{d.toc.count(countEntries(items))}</span></span>
        <span className="toc-summary-now" data-toc-now="">{now ? <Label text={now.label} lang={lang} /> : null}</span>
      </span>
      <Chevron />
    </a>
  );
}

function Row({ item, lang, current, link, issues }: {
  item: TocItem; lang: Lang; current: string; link: (slug: string) => string; issues: (n: string) => string;
}) {
  if (item.group) {
    return (
      <li className="toc-group" data-toc-item="">
        <a href={link(item.slug)} className="toc-row" data-toc-link="" data-slug={item.slug} data-level="0"
          aria-current={item.slug === current ? "location" : undefined}>
          <span className="toc-label"><Label text={item.label} lang={lang} /></span>
        </a>
      </li>
    );
  }
  const open = item.slug === current || item.children.some((c) => c.slug === current);
  return (
    <li className="toc-item" data-toc-item="" data-open={open ? "" : undefined}>
      <a href={link(item.slug)} className="toc-row" data-toc-link="" data-slug={item.slug} data-level="1"
        aria-current={item.slug === current ? "location" : undefined}>
        {item.extra || item.number === undefined
          ? <span className="toc-num" data-dot="" aria-hidden="true" />
          : <span className="toc-num">{digits(item.number, lang)}</span>}
        <span className="toc-label">
          {item.extra && item.tpl && <Chip tpl={item.tpl} lang={lang} />}
          <Label text={item.label} lang={lang} />
        </span>
        {item.children.length > 0 && <span className="toc-badge">{issues(digits(item.children.length, lang))}</span>}
      </a>
      {item.children.length > 0 && (
        <div className="toc-kids" inert={!open}>
          <ol>
            {item.children.map((c) => (
              <li key={c.slug} data-toc-item="">
                <a href={link(c.slug)} className="toc-row" data-toc-link="" data-slug={c.slug} data-level="2" data-parent={item.slug}
                  aria-current={c.slug === current ? "location" : undefined}>
                  <span className="toc-num" data-dot="" aria-hidden="true" />
                  <span className="toc-label">
                    {c.tpl && <Chip tpl={c.tpl} lang={lang} />}
                    <Label text={c.label} lang={lang} />
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      )}
    </li>
  );
}

function Chip({ tpl, lang }: { tpl: string; lang: Lang }) {
  const label = m(lang).tpl[tpl as keyof ReturnType<typeof m>["tpl"]];
  return label ? <span className="tpl-chip" data-tpl={tpl}>{label}</span> : null;
}

/** A label; on Urdu pages, Arabic words quoted in it are set in the Arabic font. */
function Label({ text, lang }: { text: string; lang: Lang }) {
  if (lang !== "ur") return <span data-label="">{text}</span>;
  const runs = scriptRuns(text);
  if (runs.length === 1 && !runs[0].ar) return <span data-label="">{text}</span>;
  return (
    <span data-label="">
      {runs.map((r, i) => (r.ar ? <span key={i} lang="ar">{r.text}</span> : r.text))}
    </span>
  );
}

// lucide-style icons (24-unit grid, 1.75 stroke), inline so no icon package is added.
const icon = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
function ListIcon() {
  return <svg {...icon} className="toc-icon"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>;
}
function SearchIcon() {
  return <svg {...icon}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>;
}
function Chevron() {
  return <svg {...icon} className="toc-chevron"><path d="m6 9 6 6 6-6" /></svg>;
}
function Close() {
  return <svg {...icon}><path d="M18 6 6 18M6 6l12 12" /></svg>;
}
function Arrow({ up = false }: { up?: boolean }) {
  return <svg {...icon}>{up ? <path d="M12 19V5M5 12l7-7 7 7" /> : <path d="M12 5v14M19 12l-7 7-7-7" />}</svg>;
}
