import { type Block, translationOf } from "@/lib/api";
import { digits, type Lang } from "@/lib/i18n";
import { balanceData, balanceRuns, type FigureKind } from "@/lib/figures";
import { RichText } from "../RichText";
import { ChartTooltip, FigureStepper } from "./FigureControls";

/**
 * Explanatory figures (lib/figures.ts). Urdu only: the books they explain are read in Urdu.
 * Every figure says it is the site's drawing of the book's own numbers, and keeps a table view.
 */

const UR = "۰۱۲۳۴۵۶۷۸۹";
/** 1804000 → "۱،۸۰۴،۰۰۰" */
const n = (x: number) => Math.round(x).toLocaleString("en-US").replace(/,/g, "،").replace(/[0-9]/g, (d) => UR[Number(d)]);

/** Arithmetic reads left to right, as in Urdu maths books: «۱۲ + ۶ = ۱۸». */
const Sum = ({ children }: { children: React.ReactNode }) => <bdi dir="ltr" className="viz-sum">{children}</bdi>;

const NOTE = "یہ خاکہ ویب سائٹ کی طرف سے ہے: اس میں صرف وہی اعداد ہیں جو کتاب میں دیے گئے ہیں، عبارت مصنف کی ہے۔";

const STEP_LABELS = {
  prev: "پچھلا", next: "اگلا قدم", all: "سب ایک ساتھ", replay: "دوبارہ شروع",
  stepOf: "قدم {i} از {n}",
};

export type ItemLink = { href: string; title: string };

export function Figure({ kind, folded, lang = "ur", links }: { kind: FigureKind; folded: Block[]; lang?: Lang; links?: Map<number, ItemLink> }) {
  if (kind === "reasons-map") return <ReasonsMap blocks={folded} lang={lang} links={links ?? new Map()} />;
  if (kind === "steps") return <Steps blocks={folded} lang={lang} />;
  return kind === "profit-share" ? <ProfitShare /> : <MonthlyBalance blocks={folded} />;
}

/* ── Figures drawn from the blocks' own text, in every language ─────────────────────────── */

const LIST_TEXT = {
  ur: { kicker: "وضاحتی خاکہ", map: (n: string) => `${n} وجوہ ایک نظر میں`, steps: "معاملہ قدم بہ قدم", open: "تفصیل", note: "ترتیب ویب سائٹ کی ہے؛ ہر خانے کی عبارت مصنف کی ہے، پوری۔" },
  en: { kicker: "Explanatory figure", map: (n: string) => `The ${n} reasons at a glance`, steps: "The contract, step by step", open: "Details", note: "The layout is the site's; the text in each box is the author's, in full." },
  ar: { kicker: "شكل توضيحي", map: (n: string) => `الوجوه الـ${n} في نظرة`, steps: "المعاملة خطوةً خطوة", open: "التفصيل", note: "الترتيب من الموقع؛ ونص كل خانة للمؤلف كاملًا." },
} as const;

/** The paragraph in the reader's language, without its «(n)»: the number is drawn beside it. */
function itemText(b: Block, lang: Lang) {
  const text = lang === "ur" ? b.text_ur : translationOf(b, lang)?.text || b.text_ur;
  return text.trim().replace(/^\(\s*[۰-۹٠-٩0-9]+\s*\)\s*/, "");
}

/** The paragraph without its opening words when they are the heading just above it (tile ① would say it twice). */
function afterTitle(text: string, title: string) {
  const squash = (x: string) => x.replace(/\s+/g, " ").trim();
  const t = squash(title);
  const body = squash(text);
  return t && body.startsWith(t) && body.length > t.length + 2 ? body.slice(t.length).replace(/^[\s:،,؛-]+/, "") : text;
}

function ListHead({ title, lang }: { title: string; lang: Lang }) {
  return (
    <figcaption className="viz-head">
      <span className="viz-kicker">{LIST_TEXT[lang].kicker}</span>
      <span className="viz-title">{title}</span>
    </figcaption>
  );
}

function ReasonsMap({ blocks, lang, links }: { blocks: Block[]; lang: Lang; links: Map<number, ItemLink> }) {
  const t = LIST_TEXT[lang];
  return (
    <figure className="viz" data-viz="reasons-map" aria-label={t.map(digits(blocks.length, lang))}>
      <ListHead title={t.map(digits(blocks.length, lang))} lang={lang} />
      <ol className="viz-map">
        {blocks.map((b, i) => {
          const link = links.get(i + 1);
          return (
            <li key={b.id} id={`b-${b.id}`} className="viz-tile">
              <span className="viz-num" aria-hidden="true">{digits(i + 1, lang)}</span>
              <div className="min-w-0">
                {link && <a href={link.href} className="viz-tile-title">{link.title}</a>}
                <div className="viz-tile-text"><RichText text={link ? afterTitle(itemText(b, lang), link.title) : itemText(b, lang)} /></div>
                {link && <a href={link.href} className="viz-tile-more" aria-label={`${t.open}: ${link.title}`}>{t.open} ←</a>}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="viz-note">{t.note}</p>
    </figure>
  );
}

function Steps({ blocks, lang }: { blocks: Block[]; lang: Lang }) {
  const t = LIST_TEXT[lang];
  return (
    <figure className="viz" data-viz="steps" aria-label={t.steps}>
      <ListHead title={t.steps} lang={lang} />
      <ol className="viz-flow">
        {blocks.map((b, i) => (
          <li key={b.id} id={`b-${b.id}`}>
            <span className="viz-num" aria-hidden="true">{digits(i + 1, lang)}</span>
            <div className="min-w-0"><RichText text={itemText(b, lang)} /></div>
          </li>
        ))}
      </ol>
      <p className="viz-note">{t.note}</p>
    </figure>
  );
}

function Head({ title, sub }: { title: string; sub?: string }) {
  return (
    <figcaption className="viz-head">
      <span className="viz-kicker">وضاحتی خاکہ</span>
      <span className="viz-title">{title}</span>
      {sub && <span className="viz-sub">{sub}</span>}
    </figcaption>
  );
}

/* ── چار مسائل p. 86: Bakr joins for the last six months ───────────────────────────────── */

/** A capital bar: one segment per partner, widths on a common 60-lakh scale. */
function Capital({ parts, scale }: { parts: { who: "za" | "bk"; name: string; lakh: number }[]; scale: number }) {
  return (
    <div className="viz-stack" role="img" aria-label={parts.map((p) => `${p.name} ${n(p.lakh)} لاکھ`).join("، ")}>
      {parts.map((p) => (
        <span key={p.name} className="viz-seg" data-who={p.who} style={{ width: `${(p.lakh / scale) * 100}%` }} title={`${p.name}: ${n(p.lakh)} لاکھ`}>
          {p.name} {n(p.lakh)}
        </span>
      ))}
    </div>
  );
}

function ProfitShare() {
  const total = 12 + 6;
  return (
    <figure className="viz" data-viz="profit-share" aria-label="بکر کا حصہ: تجویز شدہ طریقہ اور کتاب کا حساب">
      <Head title="بکر کا حصہ: تجویز شدہ طریقہ اور کتاب کا حساب" sub="رقوم لاکھ روپے میں" />
      <FigureStepper total={4} labels={STEP_LABELS} />
      <ol className="viz-steps">
        <li data-step-n="1" data-on="">
          <p className="viz-step-title"><b>۱</b> سال کے دو حصے</p>
          <div className="viz-halves">
            <div className="viz-half">
              <p className="viz-half-title">پہلے چھ ماہ</p>
              <Capital scale={60} parts={[{ who: "za", name: "زید", lakh: 20 }, { who: "za", name: "عمرو", lakh: 20 }]} />
              <p className="viz-empty">بکر ابھی شریک نہیں</p>
              <dl className="viz-facts"><div><dt>سرمایہ</dt><dd>{n(40)}</dd></div><div><dt>نفع</dt><dd>{n(12)}</dd></div></dl>
            </div>
            <div className="viz-half">
              <p className="viz-half-title">آخری چھ ماہ</p>
              <Capital scale={60} parts={[{ who: "za", name: "زید", lakh: 20 }, { who: "za", name: "عمرو", lakh: 20 }, { who: "bk", name: "بکر", lakh: 20 }]} />
              <p className="viz-empty viz-joined">بکر شریک ہوا</p>
              <dl className="viz-facts"><div><dt>سرمایہ</dt><dd>{n(60)}</dd></div><div><dt>نفع</dt><dd>{n(6)}</dd></div></dl>
            </div>
          </div>
        </li>

        <li data-step-n="2" data-on="">
          <p className="viz-step-title"><b>۲</b> تجویز شدہ طریقہ: پورے سال کے نفع کا ۶/۱</p>
          <p className="viz-math">پورے سال کا نفع: <Sum>{n(12)} + {n(6)} = {n(total)}</Sum> لاکھ؛ بکر کا حصہ: <Sum>{n(total)} ÷ {n(6)} = <b>{n(3)}</b></Sum> لاکھ</p>
          <Compare rows={[{ label: "بکر کو ملا", parts: [{ lakh: 2, kind: "own", text: "۲" }, { lakh: 1, kind: "past", text: "۱" }] }]} />
          <p className="viz-key"><i data-kind="own" /> {n(2)} آخری چھ ماہ کے نفع سے <i data-kind="past" /> {n(1)} پہلے چھ ماہ کے نفع سے</p>
        </li>

        <li data-step-n="3" data-on="">
          <p className="viz-step-title"><b>۳</b> کتاب کے مطابق: صرف آخری چھ ماہ کے نفع کا ۳/۱</p>
          <p className="viz-math">آخری چھ ماہ کا نفع {n(6)} لاکھ؛ بکر کا حصہ: <Sum>{n(6)} ÷ {n(3)} = <b>{n(2)}</b></Sum> لاکھ</p>
          <Compare rows={[
            { label: "تجویز شدہ", parts: [{ lakh: 2, kind: "own", text: "۲" }, { lakh: 1, kind: "past", text: "۱" }] },
            { label: "کتاب کے مطابق", parts: [{ lakh: 2, kind: "own", text: "۲" }] },
          ]} />
        </li>

        <li data-step-n="4" data-on="">
          <p className="viz-step-title"><b>۴</b> فرق: {n(1)} لاکھ</p>
          <blockquote className="viz-quote">
            ’’اس حصے میں بکر کو گزشتہ ان چھ ماہ کا بھی ایک لاکھ نفع دیا گیا جن میں بکر کا مال، عمل اور ضمان نہیں تھا‘‘
          </blockquote>
        </li>
      </ol>
      <div className="viz-legend" aria-hidden="true">
        <span><i data-who="za" /> زید و عمرو</span>
        <span><i data-who="bk" /> بکر</span>
        <span><i data-kind="past" /> پہلے چھ ماہ کا نفع (جب بکر شریک نہ تھا)</span>
      </div>
      <details className="viz-table">
        <summary>اعداد جدول کی صورت میں</summary>
        <table className="data-table">
          <thead><tr><th></th><th>سرمایہ</th><th>نفع</th><th>بکر کا حصہ</th></tr></thead>
          <tbody>
            <tr><td>پہلے چھ ماہ</td><td>{n(40)}</td><td>{n(12)}</td><td>—</td></tr>
            <tr><td>آخری چھ ماہ</td><td>{n(60)}</td><td>{n(6)}</td><td>{n(2)} (۳/۱)</td></tr>
            <tr><td>تجویز شدہ طریقہ</td><td></td><td>{n(18)}</td><td>{n(3)} (۶/۱)</td></tr>
            <tr><td>فرق</td><td></td><td></td><td>{n(1)}</td></tr>
          </tbody>
        </table>
      </details>
      <p className="viz-note">{NOTE}</p>
    </figure>
  );
}

/** Bars on one 3-lakh scale; the past-profit part hatched and labelled, never colour alone. */
function Compare({ rows }: { rows: { label: string; parts: { lakh: number; kind: "own" | "past"; text: string }[] }[] }) {
  const scale = 3;
  return (
    <div className="viz-compare">
      {rows.map((r) => {
        const sum = r.parts.reduce((a, p) => a + p.lakh, 0);
        return (
          <div key={r.label} className="viz-row">
            <span className="viz-row-label">{r.label}</span>
            <span className="viz-track">
              {r.parts.map((p) => (
                <span key={p.kind} className="viz-fill" data-kind={p.kind} style={{ width: `${(p.lakh / scale) * 100}%` }}
                  title={`${p.kind === "past" ? "پہلے چھ ماہ کے نفع سے" : "آخری چھ ماہ کے نفع سے"}: ${n(p.lakh)} لاکھ`}>
                  {p.text}
                </span>
              ))}
            </span>
            <span className="viz-row-value">{n(sum)} لاکھ</span>
          </div>
        );
      })}
    </div>
  );
}

/* ── A daily balance table, drawn ─────────────────────────────────────────────────────────── */

function MonthlyBalance({ blocks }: { blocks: Block[] }) {
  const { rows, printedTotal } = balanceData(blocks);
  if (rows.length < 2) return <>{blocks.map((b) => <div key={b.id} id={`b-${b.id}`}><RichText text={b.text_ur} /></div>)}</>;
  const total = rows.reduce((a, r) => a + r.balance, 0);
  const avg = total / rows.length;
  const max = Math.max(...rows.map((r) => r.balance));
  const min = Math.min(...rows.map((r) => r.balance));
  const runs = balanceRuns(rows);
  const month = rows[0].label.split("/")[1] ?? "";

  // Chart geometry. Time runs right to left, as Urdu reads; the value axis sits on the right.
  const W = 640, H = 300, top = 26, bottom = 40, left = 14, right = 64;
  const plotW = W - left - right, plotH = H - top - bottom;
  const bw = plotW / rows.length;
  const yMax = Math.ceil(max / 50000) * 50000 || max;
  const x = (day: number) => W - right - day * bw; // left edge of the day's slot
  const y = (v: number) => top + plotH - (v / yMax) * plotH;
  const ticks = Array.from({ length: yMax / 50000 + 1 }, (_, i) => i * 50000);
  // Reference lines for the two methods a line can show apart from the baseline; the minimum sits on
  // the axis, so it is named on its run of bars and in the cards below. SVG text here is RTL:
  // textAnchor "start" puts a label's right edge at x.
  const refs = [
    { v: max, label: `(۱) زیادہ سے زیادہ: ${n(max)}` },
    { v: avg, label: `(۳) اوسط: ${n(avg)}` },
  ];

  return (
    <figure className="viz" data-viz="monthly-balance" aria-label={`${month} کا روزانہ بیلنس`}>
      {blocks.map((b) => <span key={b.id} id={`b-${b.id}`} className="viz-anchor" />)}
      <Head title={`کھاتے کا روزانہ بیلنس — ${month}`} sub={`گوشوارے کے ${n(rows.length)} دن، اور بیلنس کے تین ممکنہ حساب`} />
      <div className="viz-chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`روزانہ بیلنس: ${runs.map((r) => `${n(r.from)} تا ${n(r.to)} ${month}: ${n(r.balance)}`).join("؛ ")}`}>
          {ticks.map((t) => (
            <g key={t} className="viz-grid">
              <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} />
              <text x={W - right + 8} y={y(t) + 4} textAnchor="end">{n(t)}</text>
            </g>
          ))}
          {rows.map((r) => (
            <g key={r.day} data-tip={`${r.label}: ${n(r.balance)}`} tabIndex={0} className="viz-day">
              <rect className="viz-hit" x={x(r.day)} y={top} width={bw} height={plotH} />
              <rect className="viz-bar" x={x(r.day) + 1} width={bw - 2}
                y={Math.min(y(r.balance), top + plotH - 2)} height={Math.max(plotH - (y(r.balance) - top), 2)} rx={Math.min(2, (bw - 2) / 2)} />
            </g>
          ))}
          {runs.map((r) => {
            const cx = (x(r.from) + bw + x(r.to)) / 2;
            const tall = r.balance > yMax * 0.5;
            // Two short lines (value, then days): no punctuation between a number and a word to reorder.
            const vy = tall ? y(r.balance) + 20 : Math.min(y(r.balance), top + plotH - 2) - 24;
            return (
              <text key={r.from} className={tall ? "viz-runlabel viz-runlabel-in" : "viz-runlabel"} x={cx} y={vy} textAnchor="middle">
                <tspan x={cx}>{r.balance === min ? `(۲) ${n(r.balance)}` : n(r.balance)}</tspan>
                <tspan x={cx} dy="1.3em">{n(r.days)} دن</tspan>
              </text>
            );
          })}
          {refs.map((f) => (
            <g key={f.label} className="viz-ref">
              <line x1={left} x2={W - right} y1={y(f.v)} y2={y(f.v)} />
              <text x={W - right - 4} y={y(f.v) - 6} textAnchor="start">{f.label}</text>
            </g>
          ))}
          <line className="viz-axis" x1={left} x2={W - right} y1={top + plotH} y2={top + plotH} />
          {[runs[0].from, ...runs.slice(1).map((r) => r.from), rows.at(-1)!.day].map((d) => (
            <text key={d} className="viz-xlabel" x={x(d) + bw / 2} y={H - bottom + 18} textAnchor="middle">{n(d)}</text>
          ))}
          <text className="viz-xlabel" x={W - right} y={H - 4} textAnchor="start">{month} کی تاریخ</text>
        </svg>
        <ChartTooltip />
      </div>

      <div className="viz-cards">
        <div className="viz-card"><span className="viz-card-n">(۱)</span><span>زیادہ سے زیادہ ماہانہ بیلنس</span><b>{n(max)}</b></div>
        <div className="viz-card"><span className="viz-card-n">(۲)</span><span>کم از کم ماہانہ بیلنس</span><b>{n(min)}</b></div>
        <div className="viz-card"><span className="viz-card-n">(۳)</span><span>ماہانہ اوسط بیلنس</span><b>{n(avg)}</b></div>
      </div>

      <table className="data-table viz-summary">
        <caption>گوشوارہ مختصراً</caption>
        <thead><tr><th>تاریخیں</th><th>دن</th><th>روزانہ بیلنس</th><th>دن × بیلنس</th></tr></thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.from}><td>{n(r.from)}–{n(r.to)} {month}</td><td>{n(r.days)}</td><td>{n(r.balance)}</td><td>{n(r.days * r.balance)}</td></tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td>میزان</td><td>{n(rows.length)}</td><td></td><td><b>{n(total)}</b>{printedTotal !== null && printedTotal === total && <span className="viz-ok" title="کتاب کے میزان کے مطابق"> ✓</span>}</td></tr>
          <tr><td>اوسط</td><td colSpan={3}><Sum>{n(total)} ÷ {n(rows.length)} = <b>{n(avg)}</b></Sum></td></tr>
        </tfoot>
      </table>

      <details className="viz-table">
        <summary>کتاب کا اصل روزانہ گوشوارہ ({n(rows.length)} دن)</summary>
        {blocks.map((b) => <RichText key={b.id} text={b.text_ur} />)}
      </details>
      <p className="viz-note">{NOTE}</p>
    </figure>
  );
}
