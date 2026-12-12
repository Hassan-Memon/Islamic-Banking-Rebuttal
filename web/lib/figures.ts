/**
 * Explanatory figures (وضاحتی خاکے) placed beside the book's own text. Editorial, like the stages:
 * a figure only redraws numbers the book itself gives, and is captioned as the site's, not the
 * author's. Placement is by the block's text, not its id, so it survives a rebuild of the blocks.
 *
 *  - "profit-share": چار مسائل's worked example of Bakr joining a running business for the last six
 *    months (printed p. 86), after the paragraph that gives the numbers.
 *  - "monthly-balance": a daily balance table (تاریخ | بیلنس), drawn as a chart with the three ways
 *    of reckoning capital the quoted passage names; the table itself stays one click away.
 *    Its numbers are read from the table blocks, never typed here.
 *  - "reasons-map": the main book's list of the twelve وجوہ (why the banking is not permissible),
 *    drawn as a map: each numbered paragraph, whole and in the author's words, as a tile that opens
 *    the chapter numbered the same «(k)». Every language: the text is the block's own.
 *  - "steps": the dossier's «… کی صورت» lists (how bank مرابحہ and car اجارہ run), as a sequence of
 *    numbered steps. Every language, the blocks' own text.
 * Both take the numbered paragraphs after an intro paragraph and draw them in their place; nothing
 * of the text is left out, so nothing is folded away.
 */

import type { Block } from "./api.ts";
import { strip } from "./text.ts";

export type FigureKind = "profit-share" | "monthly-balance" | "reasons-map" | "steps";

type Rule =
  | { kind: "profit-share"; book: string; after: RegExp }
  | { kind: "monthly-balance"; table: RegExp }
  | { kind: "reasons-map" | "steps"; book: string; intro: RegExp };

const RULES: Rule[] = [
  { kind: "profit-share", book: "chaar-masail", after: /^زید اور عمرو نے بیس بیس لاکھ/ },
  { kind: "monthly-balance", table: /^\|\s*تاریخ\s*\|\s*بیلنس\s*\|/ },
  { kind: "reasons-map", book: "ghair-soodi-bankari-munsifana-jaiza-2", intro: /^مندرجہ ذیل وجوہ کی بنا پر مروجہ اسلامی بینکاری ناجائز/ },
  { kind: "steps", book: "ijara-bunukiya", intro: /^درج ذیل امور کی پابندی کے ساتھ/ },
];

/** Figures drawn from the blocks' own text, so in every language; the others are Urdu only. */
const ANY_LANG: FigureKind[] = ["reasons-map", "steps"];

/** «(۳) …» → 3; null when the paragraph is not numbered. */
export function itemNumber(b: Block): number | null {
  const m = strip(b.text_ur).trim().match(/^\(([۰-۹0-9]+)\)/);
  return m ? urduNumber(m[1]) : null;
}

const lead = (b: Block) => strip(b.text_ur).replace(/\s+/g, " ").trim();

export type Laid<T> = { block: Block } & T;
export type Item<T> =
  | ({ kind: "block" } & Laid<T>)
  | { kind: "figure"; figure: FigureKind; key: string; folded: Block[] };

/**
 * The section's blocks with figures put in: after a matched block, or in place of a run of
 * consecutive table blocks (the figure then carries those blocks as its "original table").
 */
export function withFigures<T>(book: string, laid: Laid<T>[], lang = "ur"): Item<T>[] {
  const out: Item<T>[] = [];
  const allowed = (k: FigureKind) => lang === "ur" || ANY_LANG.includes(k);
  for (let i = 0; i < laid.length; i++) {
    const b = laid[i].block;
    const list = RULES.find((r) => (r.kind === "reasons-map" || r.kind === "steps") && r.book === book && allowed(r.kind) && r.intro.test(lead(b)));
    if (list) {
      // The intro stays as text; the run of numbered paragraphs «(۱)», «(۲)» … after it becomes the figure.
      out.push({ kind: "block", ...laid[i] });
      const items: Block[] = [];
      while (i + 1 < laid.length && itemNumber(laid[i + 1].block) === items.length + 1) items.push(laid[++i].block);
      if (items.length >= 2) out.push({ kind: "figure", figure: list.kind, key: `fig-${items[0].id}`, folded: items });
      else for (const x of items) out.push({ kind: "block", ...laid.find((l) => l.block === x)! });
      continue;
    }
    const table = allowed("monthly-balance") && RULES.find((r) => r.kind === "monthly-balance" && r.table.test(b.text_ur.trim()));
    if (table) {
      const folded: Block[] = [];
      while (i < laid.length && table.kind === "monthly-balance" && table.table.test(laid[i].block.text_ur.trim())) {
        folded.push(laid[i].block);
        i++;
      }
      i--;
      out.push({ kind: "figure", figure: "monthly-balance", key: `fig-${folded[0].id}`, folded });
      continue;
    }
    out.push({ kind: "block", ...laid[i] });
    const after = allowed("profit-share") && RULES.find((r) => r.kind === "profit-share" && r.book === book && r.after.test(lead(b)));
    if (after) out.push({ kind: "figure", figure: after.kind, key: `fig-${b.id}`, folded: [] });
  }
  return out;
}

const URDU_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
/** "۱۲،۰۰۰" → 12000; "۱/جنوری" → 1 (the day). */
export function urduNumber(s: string): number {
  const ascii = s.replace(/[۰-۹]/g, (d) => String(URDU_DIGITS.indexOf(d))).replace(/[،,٬\s]/g, "");
  const m = ascii.match(/\d+/);
  return m ? Number(m[0]) : NaN;
}

export type BalanceRow = { day: number; label: string; balance: number };
export type BalanceData = { rows: BalanceRow[]; printedTotal: number | null };

/** Rows of the daily balance table(s), as printed; a row without a date is the printed total. */
export function balanceData(blocks: Block[]): BalanceData {
  const rows: BalanceRow[] = [];
  let printedTotal: number | null = null;
  for (const b of blocks) {
    for (const line of b.text_ur.split("\n")) {
      const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      if (cells.length < 2 || /^[-:\s]*$/.test(cells[0] + cells[1]) || /تاریخ/.test(cells[0])) continue;
      const balance = urduNumber(cells[1]);
      if (Number.isNaN(balance)) continue;
      if (!cells[0]) printedTotal = balance;
      else rows.push({ day: urduNumber(cells[0]), label: cells[0], balance });
    }
  }
  return { rows, printedTotal };
}

/** Runs of equal balance: [{from, to, days, balance}], for the summary table. */
export function balanceRuns(rows: BalanceRow[]) {
  const runs: { from: number; to: number; days: number; balance: number }[] = [];
  for (const r of rows) {
    const last = runs.at(-1);
    if (last && last.balance === r.balance && last.to === r.day - 1) { last.to = r.day; last.days++; }
    else runs.push({ from: r.day, to: r.day, days: 1, balance: r.balance });
  }
  return runs;
}
