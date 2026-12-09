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
 */

import type { Block } from "./api";
import { strip } from "./text";

export type FigureKind = "profit-share" | "monthly-balance";

type Rule =
  | { kind: "profit-share"; book: string; after: RegExp }
  | { kind: "monthly-balance"; table: RegExp };

const RULES: Rule[] = [
  { kind: "profit-share", book: "chaar-masail", after: /^زید اور عمرو نے بیس بیس لاکھ/ },
  { kind: "monthly-balance", table: /^\|\s*تاریخ\s*\|\s*بیلنس\s*\|/ },
];

const lead = (b: Block) => strip(b.text_ur).replace(/\s+/g, " ").trim();

export type Laid<T> = { block: Block } & T;
export type Item<T> =
  | ({ kind: "block" } & Laid<T>)
  | { kind: "figure"; figure: FigureKind; key: string; folded: Block[] };

/**
 * The section's blocks with figures put in: after a matched block, or in place of a run of
 * consecutive table blocks (the figure then carries those blocks as its "original table").
 */
export function withFigures<T>(book: string, laid: Laid<T>[]): Item<T>[] {
  const out: Item<T>[] = [];
  for (let i = 0; i < laid.length; i++) {
    const b = laid[i].block;
    const table = RULES.find((r) => r.kind === "monthly-balance" && r.table.test(b.text_ur.trim()));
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
    const after = RULES.find((r) => r.kind === "profit-share" && r.book === book && r.after.test(lead(b)));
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
