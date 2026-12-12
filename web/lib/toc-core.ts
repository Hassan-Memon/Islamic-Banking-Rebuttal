/**
 * The side index (فہرست) of a reader page: pure logic, no DOM and no imports, so it can be tested
 * with `node --test` (lib/toc-core.test.ts). Building rows from a book (lib/toc.ts), the markup
 * (components/SideIndex.tsx) and the scrolling behaviour (components/SideIndexClient.tsx) use it.
 */

/** A section as the index needs it, in reading order. */
export type TocSection = {
  slug: string;
  label: string;
  kind: string;
  template: string;
  parent_slug: string | null;
};

export type TocItem = {
  slug: string;
  label: string;
  /** A heading over the items after it: bold, not numbered; numbering restarts under it. */
  group?: boolean;
  /** Not a counted entry (an introduction, a صورت before the امور): a dot instead of a number. */
  extra?: boolean;
  /** The entry's own number (an امر's number as printed); otherwise its place since the last group. */
  number?: number;
  /** Section type, shown as a chip (حکم / تبصرہ / قانون / صورت …). */
  tpl?: string;
  /** Level 2: the sections read under this one. */
  children: TocItem[];
};

// ── Building the tree ────────────────────────────────────────────────────────────────

const DIGIT_SETS = ["۰۱۲۳۴۵۶۷۸۹", "٠١٢٣٤٥٦٧٨٩"];
export function toAsciiDigits(s: string): string {
  return s.replace(/[۰-۹٠-٩]/g, (c) => {
    for (const set of DIGIT_SETS) {
      const i = set.indexOf(c);
      if (i >= 0) return String(i);
    }
    return c;
  });
}

/** «خلافِ شرع امر نمبر ۱: …» → its number and the rest of the title, in the three languages. */
const VIOLATION_PREFIX = [
  /^\s*خلافِ?\s*شرع\s*امر\s*نمبر\s*([۰-۹0-9]+)\s*[:：،]\s*/,
  /^\s*Contravention of the Shari['’]ah No\.?\s*([0-9]+)\s*:\s*/i,
  /^\s*المخالفة الشرعية رقم\s*\(?\s*([٠-٩0-9]+)\s*\)?\s*[:：]\s*/,
];
export function splitNumbered(label: string): { n: number; rest: string } | null {
  for (const re of VIOLATION_PREFIX) {
    const m = re.exec(label);
    if (m) return { n: Number(toAsciiDigits(m[1])), rest: label.slice(m[0].length).trim() || label };
  }
  return null;
}

/**
 * Dossier books (اجارہ بنوکیہ): each «… اور خلافِ شرع امور» chapter is a group, each امر an entry
 * numbered as printed, and the sections read after an امر (its قانون / حکم / تبصرہ and the
 * discussion) its level 2. Built from reading order, because the transcription's heading levels
 * are not consistent (an امر is sometimes a chapter, sometimes an issue).
 */
export function dossierTree(list: TocSection[]): TocItem[] {
  const out: TocItem[] = [];
  let cur: TocItem | null = null;
  for (const s of list) {
    if (s.template === "contract" && s.kind === "chapter") {
      out.push({ slug: s.slug, label: s.label, group: true, children: [] });
      cur = null;
    } else if (s.template === "violation") {
      const num = splitNumbered(s.label);
      cur = { slug: s.slug, label: num?.rest ?? s.label, number: num?.n, children: [] };
      out.push(cur);
    } else if (cur) {
      cur.children.push({ slug: s.slug, label: s.label, tpl: s.template || undefined, children: [] });
    } else {
      out.push({ slug: s.slug, label: s.label, extra: true, tpl: s.template || undefined, children: [] });
    }
  }
  // An امر without a printed number is numbered by place, like any entry.
  return numberItems(out);
}

/**
 * Other books: the outline's chapters as entries, their sections as level 2. `groups` names
 * chapters that head a stage: they become group rows and their own sections are entries under them.
 */
export function chapterTree(list: TocSection[], groups: Set<string> = new Set()): TocItem[] {
  const out: TocItem[] = [];
  // The row each slug lives under: a deeper section joins its level-1 ancestor (two levels only).
  const home = new Map<string, TocItem | "group">();
  for (const s of list) {
    const item: TocItem = { slug: s.slug, label: s.label, tpl: s.template || undefined, children: [] };
    if (s.kind === "appendix") item.extra = true;
    const parent = s.parent_slug ? home.get(s.parent_slug) : undefined;
    if (parent && typeof parent !== "string") {
      parent.children.push(item);
      home.set(s.slug, parent);
    } else {
      if (!parent && groups.has(s.slug)) item.group = true;
      out.push(item);
      home.set(s.slug, item.group ? "group" : item);
    }
  }
  return numberItems(out);
}

/**
 * A review book's main مسائل: top-level sections titled «(۱) …», «(۲) …» in an unbroken sequence
 * from 1. The transcription keeps every heading at one level, so a مسئلہ's own sub-points sit beside
 * it; counting from 1 and accepting only the next number skips the sub-points that restart their
 * own numbering («(۱) اصل مسئلہ» inside the eleventh). Takes the Urdu titles; returns slug → number.
 */
const PAREN_NUMBER = /^\s*\(\s*([۰-۹٠-٩0-9]+)\s*\)\s*/;
export function numberedIssues(roots: { slug: string; title: string }[]): Map<string, number> {
  const out = new Map<string, number>();
  let want = 1;
  for (const r of roots) {
    const m = PAREN_NUMBER.exec(r.title);
    if (m && Number(toAsciiDigits(m[1])) === want) out.set(r.slug, want++);
  }
  return out;
}

/** «(۳) محدود ذمہ داری» → «محدود ذمہ داری» (the number is shown on its own). */
export const withoutNumber = (title: string) => title.replace(PAREN_NUMBER, "").trim() || title;

/** Numbers each counted entry by its place since the last group, unless it has its own. */
export function numberItems(items: TocItem[]): TocItem[] {
  let n = 0;
  for (const it of items) {
    if (it.group) n = 0;
    else if (!it.extra) {
      n = it.number ?? n + 1;
      it.number = n;
    }
  }
  return items;
}

/** The count in the index header: real entries only (no group rows, no extras, no level 2). */
export function countEntries(items: TocItem[]): number {
  return items.filter((i) => !i.group && !i.extra).length;
}

/** Every row in reading order (level 1 and level 2): the order the reader moves through them. */
export function flatSlugs(items: TocItem[]): string[] {
  return items.flatMap((i) => [i.slug, ...i.children.map((c) => c.slug)]);
}

// ── Filter ───────────────────────────────────────────────────────────────────────────

const DROP = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/; // harakat, Quranic marks, tatweel
const FOLD: Record<string, string> = {
  "آ": "ا", "أ": "ا", "إ": "ا", "ٱ": "ا",
  "ي": "ی", "ى": "ی", "ئ": "ی", "ې": "ی",
  "ك": "ک",
  "ة": "ہ", "ۃ": "ہ", "ه": "ہ", "ھ": "ہ",
  "ؤ": "و",
};

/** Folded text for matching, with where each folded character came from in the original. */
export function fold(text: string): { text: string; from: number[] } {
  let out = "";
  const from: number[] = [];
  let space = true; // collapse runs of space, drop leading space
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (DROP.test(c) || c === "‌" || c === "‍") continue;
    if (/\s/.test(c)) {
      if (!space) {
        out += " ";
        from.push(i);
      }
      space = true;
      continue;
    }
    space = false;
    const f = FOLD[c] ?? toAsciiDigits(c).toLowerCase();
    out += f;
    for (let k = 0; k < f.length; k++) from.push(i);
  }
  if (out.endsWith(" ")) {
    out = out.slice(0, -1);
    from.pop();
  }
  return { text: out, from };
}

/** Where `query` matches `label` (original indices, end exclusive), ignoring diacritics and letter forms. */
export function matchRange(label: string, query: string): [number, number] | null {
  const q = fold(query).text;
  if (!q) return null;
  const l = fold(label);
  const at = l.text.indexOf(q);
  if (at < 0) return null;
  let end = l.from[at + q.length - 1] + 1;
  while (end < label.length && DROP.test(label[end])) end++; // keep a letter's harakat with it
  let start = l.from[at];
  // Arabic script joins letters: a highlight that cuts a word breaks its shape, so mark whole words.
  if (/[\u0600-\u06FF]/.test(label.slice(start, end))) {
    while (start > 0 && !WORD_END.test(label[start - 1])) start--;
    while (end < label.length && !WORD_END.test(label[end])) end++;
  }
  return [start, end];
}
const WORD_END = /[\s"'“”‘’«»(),:؛،.!؟?]/;

/** The filter box is noise on a short list. */
export const FILTER_MIN = 12;

// ── Which section is being read ──────────────────────────────────────────────────────

export type Target = { slug: string; top: number };

/**
 * The active entry: the last target (in document order) whose top has passed the reading line.
 * Targets side by side (cards in one grid row) share a top: the first of the row is kept.
 * At the bottom of the page the last short sections never reach the line, so the last one whose
 * top is on screen wins. Before the first target, the first one.
 */
export function pickActive(targets: Target[], line: number, atBottom = false, viewHeight = Infinity): string | null {
  let active: Target | null = null;
  for (const t of targets) {
    if (t.top <= line && (!active || t.top > active.top + 2)) active = t;
  }
  if (atBottom) {
    for (const t of targets) {
      if (t.top >= 0 && t.top < viewHeight && (!active || t.top > active.top + 2)) active = t;
    }
  }
  return active?.slug ?? targets[0]?.slug ?? null;
}

// ── Mixed scripts in a label ─────────────────────────────────────────────────────────

/**
 * An Urdu label quoting Arabic («نذر معلق بشرط يُرَادُ كَوْنُه»): the Arabic words, so they can be
 * set in the Arabic font. Urdu itself writes a single zer or hamza (خلافِ، اِجارۂ), so a word
 * counts as Arabic only with two or more harakat, a tanween or sukun, or a letter Urdu does not use.
 * Quote marks stay with the word they touch; no character is lost.
 */
const HARAKAT = /[ً-ْ]/g;
const ARABIC_ONLY = /[ً-ٍْةأإ]/;
export function isArabicWord(word: string): boolean {
  return ARABIC_ONLY.test(word) || (word.match(HARAKAT)?.length ?? 0) >= 2;
}

export type Run = { text: string; ar: boolean };
export function scriptRuns(label: string): Run[] {
  const tokens = label.split(/(\s+)/);
  const runs: Run[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok) continue;
    const space = /^\s+$/.test(tok);
    // A space between two Arabic words belongs to the Arabic run.
    const ar = space
      ? runs.at(-1)?.ar === true && tokens.slice(i + 1).find((x) => x && !/^\s+$/.test(x)) !== undefined
        && isArabicWord(tokens.slice(i + 1).find((x) => x && !/^\s+$/.test(x))!)
      : isArabicWord(tok);
    const last = runs.at(-1);
    if (last && last.ar === ar) last.text += tok;
    else runs.push({ text: tok, ar });
  }
  return runs;
}
