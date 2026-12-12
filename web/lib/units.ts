/**
 * Reading units, built from the order of a book's sections and their template tags
 * (backend: library/templates_tagging.py). They only decide layout: which sections read together
 * on one page, which steps a learner walks through. No words are added to the book.
 *
 * The tree in the data follows the transcription's heading levels, which are not consistent
 * (a وجہ is sometimes a chapter, sometimes an issue), so units follow reading order instead.
 */

import { type BookExport, readableSections, type Section, type SectionTemplate } from "./api";
import { type PartDef, PARTS, STAGES } from "./stages";
import { strip } from "./text";

/** primer: a وجہ, the four madhabs' عبارات and any شبہات, closed by its «حرمت کا عنصر». */
const PRIMER_MEMBERS: SectionTemplate[] = ["evidence", "hurmat", "objection", "answer", ""];

export type Unit = { lead: Section; members: Section[] };

/** The primer unit a section leads or belongs to, if any. */
export function primerUnit(book: BookExport, slug: string): Unit | null {
  const list = readableSections(book);
  for (let i = 0; i < list.length; i++) {
    if (list[i].template !== "reason") continue;
    const members: Section[] = [];
    for (let j = i + 1; j < list.length && j <= i + 14; j++) {
      const s = list[j];
      if (!PRIMER_MEMBERS.includes(s.template)) break;
      members.push(s);
      if (s.template === "hurmat") break;
    }
    // Without a closing حرمت box the run is not a unit (stop at the evidence and objections only).
    const closed = members.some((m) => m.template === "hurmat");
    const unit = { lead: list[i], members: closed ? members : members.filter((m) => m.template === "evidence") };
    if (unit.lead.slug === slug || unit.members.some((m) => m.slug === slug)) return unit;
  }
  return null;
}

export type Contract = { head: Section; scenario: Section | null; items: Section[] };

/** dossier: each «… خلافِ شرع امور» chapter, its صورت, and its numbered امور in order. */
export function contracts(book: BookExport): Contract[] {
  const list = readableSections(book);
  const out: Contract[] = [];
  for (const s of list) {
    if (s.template === "contract" && s.kind === "chapter") out.push({ head: s, scenario: null, items: [] });
    const c = out.at(-1);
    if (!c) continue;
    if (s.template === "scenario" && !c.scenario) c.scenario = s;
    if (s.template === "violation") c.items.push(s);
  }
  return out;
}

/** The امر a dossier section falls under (the last one before it in reading order). */
export function violationOf(book: BookExport, slug: string): Section | null {
  let last: Section | null = null;
  for (const s of readableSections(book)) {
    if (s.template === "violation") last = s;
    else if (s.template === "contract") last = null;
    if (s.slug === slug) return last;
  }
  return null;
}

/** Sections from an امر up to the next one (its قانون / حکم / تبصرہ, and the discussion between). */
export function violationParts(book: BookExport, lead: Section): Section[] {
  const list = readableSections(book);
  const i = list.findIndex((s) => s.slug === lead.slug);
  const out: Section[] = [];
  for (let j = i + 1; j < list.length; j++) {
    if (list[j].template === "violation" || list[j].template === "contract") break;
    out.push(list[j]);
  }
  return out;
}

export const MADHAB_ORDER = ["hanafi", "maliki", "shafii", "hanbali"] as const;
export type Madhab = (typeof MADHAB_ORDER)[number];

const FOLD: Record<string, string> = { "ه": "ہ", "ھ": "ہ", "ي": "ی", "ى": "ی", "ك": "ک" };
export function madhabOf(title: string): Madhab | null {
  const t = title.replace(/[هھيىك]/g, (c) => FOLD[c]);
  if (t.includes("حنفی")) return "hanafi";
  if (t.includes("مالکی")) return "maliki";
  if (t.includes("شافعی")) return "shafii";
  if (t.includes("حنبلی")) return "hanbali";
  return null;
}

/** Reading minutes at ~150 words a minute (Urdu read carefully, Arabic عبارات slower). */
export function minutes(sections: Section[]): number {
  const words = sections.flatMap((s) => s.blocks).reduce((n, b) => n + strip(b.text_ur).split(/\s+/).length, 0);
  return Math.max(1, Math.round(words / 150));
}

/** The first plain sentence of a section, for term cards and index rows. */
export function excerpt(s: Section, max = 180): string {
  const paras = s.blocks.filter((x) => x.role !== "heading" && strip(x.text_ur).trim()).map((x) => strip(x.text_ur).replace(/\s+/g, " ").trim());
  // «عقد کی دو قسمیں ہیں:» introduces the list in the next paragraph: the excerpt carries both.
  const text = paras[0]?.match(/[:：]$/) && paras[1] ? `${paras[0]} ${paras[1]}` : (paras[0] ?? "");
  return text.length > max ? `${text.slice(0, max).replace(/\s\S*$/, "")}…` : text;
}

const titleKey = (t: string) =>
  t.replace(/[هھ]/g, "ہ").replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[''"“”‘’﴾﴿()]/g, "").replace(/\s+/g, " ").trim();

export type Step = { step: Section; sections: Section[]; chapters: Section[] };

/**
 * The learning path of a primer: the stages in lib/stages.ts, each with its chapters (root
 * sections) and every section in it. Without a stage list, each root chapter is a step.
 */
export function pathSteps(book: BookExport): Step[] {
  const starts = (STAGES[book.slug] ?? []).map(titleKey);
  const isStart = (s: Section) =>
    starts.length ? !s.parent_slug && starts.some((k) => titleKey(s.title_ur).startsWith(k)) : !s.parent_slug;
  const steps: Step[] = [];
  for (const s of readableSections(book)) {
    if (isStart(s) || steps.length === 0) steps.push({ step: s, sections: [], chapters: [] });
    const cur = steps.at(-1)!;
    cur.sections.push(s);
    if (!s.parent_slug && s !== cur.step) cur.chapters.push(s);
  }
  return steps;
}

export type Part = PartDef & { n: number; sections: Section[] };

/** A book's parts (lib/stages.ts PARTS), each with its sections in reading order; [] if it has none. */
export function bookParts(book: BookExport): Part[] {
  const defs = PARTS[book.slug] ?? [];
  if (!defs.length) return [];
  const keys = defs.map((d) => titleKey(d.start));
  const parts: Part[] = defs.map((d, n) => ({ ...d, n: n + 1, sections: [] }));
  let cur = 0;
  for (const s of readableSections(book)) {
    if (!s.parent_slug) {
      const k = keys.findIndex((key, i) => i > cur && titleKey(s.title_ur).startsWith(key));
      if (k > cur) cur = k;
    }
    parts[cur].sections.push(s);
  }
  return parts;
}

/** The part a section is in, with the one before and after it. */
export function partOf(book: BookExport, slug: string): { part: Part; prev: Part | null; next: Part | null } | null {
  const parts = bookParts(book);
  const i = parts.findIndex((p) => p.sections.some((s) => s.slug === slug));
  return i < 0 ? null : { part: parts[i], prev: parts[i - 1] ?? null, next: parts[i + 1] ?? null };
}

/** pathSteps limited to one part. */
export function partSteps(book: BookExport, part: Part): Step[] {
  const inPart = new Set(part.sections.map((s) => s.slug));
  return pathSteps(book)
    .map((st) => ({
      ...st,
      sections: st.sections.filter((s) => inPart.has(s.slug)),
      chapters: st.chapters.filter((s) => inPart.has(s.slug)),
    }))
    .filter((st) => st.sections.length > 0)
    .map((st) => (inPart.has(st.step.slug) ? st : { ...st, step: st.sections[0], chapters: st.chapters.filter((c) => c !== st.sections[0]) }));
}
