import { type Block, translationOf } from "@/lib/api";
import { type Lang, META } from "@/lib/i18n";
import { arabicDisplay } from "@/lib/normalize";
import { isLongArabic } from "@/lib/text";
import { type QuoteOrigin, quoteOrigins } from "@/lib/quotes";
import { RichText } from "./RichText";

export type BlockMode = "prose" | "reply";

/**
 * Decide how each block reads. The author's own explanation is plain prose; once a passage under
 * discussion is quoted (اقتباس from «غیر سودی بینکاری», or a quotation whose source is not given),
 * the author's paragraphs that answer it are the "reply" (جائزہ), shown in the second voice until
 * the next quotation or the end of the section. A quotation cited as evidence from another work
 * (lib/quotes.ts) is not answered, so it does not start a reply.
 */
export function layoutBlocks(blocks: Block[]) {
  const origins = quoteOrigins(blocks);
  let inReply = false;
  let prevWasSource = false;
  return blocks.map((block) => {
    let mode: BlockMode = "prose";
    let showLabel = false;
    const origin: QuoteOrigin | undefined = origins.get(block.id);
    const discussed = block.role === "source" && origin !== "other";
    if (discussed) inReply = true;
    else if (block.role === "review" && inReply) {
      mode = "reply";
      showLabel = prevWasSource;
    }
    prevWasSource = discussed || (prevWasSource && block.role === "arabic");
    return { block, mode, showLabel, origin };
  });
}

export type BlockLabels = {
  quotation: string;
  review: string;
  original: string;
  stale: string;
  untranslated: string;
  copy: string;
};

/** A whole Arabic block: drop the span tags and show Arabic letter forms (lib/normalize.ts). */
const stripAr = (s: string) => arabicDisplay(s.replace(/<\/?ar>/g, ""));

/** A text in another language than the page, with its own lang/dir (e.g. Urdu inside an English page). */
function Foreign({ lang, className, children }: { lang: Lang; className?: string; children: React.ReactNode }) {
  return <div lang={lang} dir={META[lang].dir} className={className}>{children}</div>;
}

/**
 * Secondary text under a block, hidden unless the reader turns it on:
 *  - on Urdu pages: the English / Arabic translation (html[data-translation="en"|"ar"]);
 *  - on English / Arabic pages: the Urdu original (html[data-original="on"]).
 */
function Secondary({ block, lang, labels }: { block: Block; lang: Lang; labels: BlockLabels }) {
  if (lang === "ur") {
    return (
      <>
        {(["en", "ar"] as const).map((l) => {
          const tr = translationOf(block, l);
          if (!tr || (!tr.text && !tr.cite)) return null;
          return (
            <Foreign key={l} lang={l} className={`translation translation-${l} mt-3 border-t border-rule pt-2 text-ink-soft`}>
              {tr.stale && <span className="me-2 rounded bg-paper-2 px-1.5 text-xs text-gold">{l === "en" ? "Urdu text corrected since — may be outdated" : "صُحّح النص الأردي بعد الترجمة"}</span>}
              {tr.text && <RichText text={tr.text} />}
              {tr.cite && <span className="cite"><RichText text={tr.cite} /></span>}
            </Foreign>
          );
        })}
      </>
    );
  }
  if (block.role === "arabic") return null; // the Arabic is shown as is on every page
  return (
    <Foreign lang="ur" className="original mt-3 border-t border-rule pt-2 text-ink-soft">
      <span className="original-label">{labels.original}</span>
      <p><RichText text={block.text_ur} /></p>
      {block.cite_ref && <span className="cite"><RichText text={block.cite_ref} /></span>}
    </Foreign>
  );
}

/** Main text of a block in the page language, with its reference line. */
function Main({ block, lang, labels }: { block: Block; lang: Lang; labels: BlockLabels }) {
  const tr = lang === "ur" ? undefined : translationOf(block, lang);
  const cite = lang === "ur" ? block.cite_ref : tr?.cite || "";

  if (block.role === "arabic") {
    return (
      <>
        <p lang="ar" dir="rtl" className="arabic-text" data-copy-text data-arabic-long={isLongArabic(block.text_ur, true) ? "" : undefined}><RichText text={stripAr(block.text_ur)} /></p>
        {lang === "en" && tr?.text && <p className="gloss" data-copy-text>{tr.text}</p>}
        {cite && <span className="cite" data-copy-cite><RichText text={cite} /></span>}
      </>
    );
  }
  if (lang !== "ur" && !tr?.text) {
    return (
      <>
        <p className="text-xs text-muted">{labels.untranslated}</p>
        <Foreign lang="ur"><p data-copy-text><RichText text={block.text_ur} /></p></Foreign>
        {block.cite_ref && <span className="cite" data-copy-cite><RichText text={block.cite_ref} /></span>}
      </>
    );
  }
  return (
    <>
      {tr?.stale && <p className="text-xs text-gold">{labels.stale}</p>}
      <p data-copy-text data-arabic-long={isLongArabic(tr ? tr.text : block.text_ur) ? "" : undefined}><RichText text={tr ? tr.text : block.text_ur} /></p>
      {cite && <span className="cite" data-copy-cite><RichText text={cite} /></span>}
    </>
  );
}

function CopyButton({ id, label }: { id: number; label: string }) {
  return (
    <button type="button" data-copy={id} aria-label={label} title={label} className="copy-btn">
      <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" />
      </svg>
    </button>
  );
}

/** Each voice carries a text label, so the distinction never depends on colour alone. */
export function BlockView({
  block, mode, showLabel, origin, quotationLabel, lang, labels,
}: {
  block: Block; mode: BlockMode; showLabel: boolean; origin?: QuoteOrigin;
  /** Label of a quotation from the reviewed book, e.g. «اقتباس — «غیر سودی بینکاری»». */
  quotationLabel: string; lang: Lang; labels: BlockLabels;
}) {
  const id = `b-${block.id}`;
  const body = (
    <>
      <CopyButton id={block.id} label={labels.copy} />
      <Main block={block} lang={lang} labels={labels} />
      <Secondary block={block} lang={lang} labels={labels} />
    </>
  );

  switch (block.role) {
    case "source":
      return (
        <div id={id} className={`block-body voice ${origin === "other" ? "voice-cited" : "voice-source"}`} data-block={block.id} data-origin={origin}>
          <span className="voice-label">{origin === "reviewed" ? quotationLabel : labels.quotation}</span>
          {body}
        </div>
      );
    case "arabic":
      return <div id={id} className="block-body arabic-block" data-block={block.id}>{body}</div>;
    case "heading": {
      const tr = lang === "ur" ? undefined : translationOf(block, lang);
      return <h3 id={id} className="mt-8 text-xl font-bold text-accent"><RichText text={tr?.text || block.text_ur} /></h3>;
    }
    case "note":
      return <div id={id} className="block-body border-t border-rule pt-2 text-sm text-muted" data-block={block.id}>{body}</div>;
    default:
      if (mode === "reply") {
        return (
          <div id={id} className="block-body voice voice-review" data-block={block.id}>
            {showLabel && <span className="voice-label">{labels.review}</span>}
            {body}
          </div>
        );
      }
      return <div id={id} className="block-body relative my-4" data-block={block.id}>{body}</div>;
  }
}
