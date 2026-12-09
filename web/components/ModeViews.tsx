import Link from "next/link";
import { type BookExport, type Section, sectionHasLang, sectionTitle } from "@/lib/api";
import { digits, href, type Lang } from "@/lib/i18n";
import { m } from "@/lib/i18n-modes";
import {
  bookParts, contracts, excerpt, madhabOf, MADHAB_ORDER, minutes, type Part, pathSteps, type Step, type Unit,
  violationOf, violationParts,
} from "@/lib/units";
import { type BlockLabels, BlockView, layoutBlocks } from "./BlockView";

const link = (lang: Lang, book: BookExport, slug: string) => href(lang, `/books/${book.slug}/${slug}/`);

export function TplChip({ tpl, lang }: { tpl: Section["template"]; lang: Lang }) {
  const label = tpl ? m(lang).tpl[tpl] : "";
  return label ? <span className="tpl-chip" data-tpl={tpl}>{label}</span> : null;
}

/** A section's blocks, laid out as on any reader page. */
export function SectionBlocks({ section, lang, labels, quotationLabel }: {
  section: Section; lang: Lang; labels: BlockLabels; quotationLabel: string;
}) {
  return (
    <>
      {layoutBlocks(section.blocks).map(({ block, mode, showLabel, origin }) => (
        <BlockView key={block.id} block={block} mode={mode} showLabel={showLabel} origin={origin} quotationLabel={quotationLabel} lang={lang} labels={labels} />
      ))}
    </>
  );
}

/**
 * Primer: the rest of a وجہ's unit after its own blocks. Consecutive madhab sections read side by
 * side (four schools at a glance); the «حرمت کا عنصر» closes the unit in its own box.
 */
export function PrimerUnitBody({ unit, book, lang, labels, quotationLabel }: {
  unit: Unit; book: BookExport; lang: Lang; labels: BlockLabels; quotationLabel: string;
}) {
  const d = m(lang);
  const parts: ({ kind: "madhabs"; items: Section[] } | { kind: "one"; s: Section })[] = [];
  for (const s of unit.members.filter((x) => sectionHasLang(x, lang))) {
    const last = parts.at(-1);
    if (s.template === "evidence" && last?.kind === "madhabs") last.items.push(s);
    else if (s.template === "evidence") parts.push({ kind: "madhabs", items: [s] });
    else parts.push({ kind: "one", s });
  }
  return (
    <>
      {parts.map((p) => {
        if (p.kind === "madhabs") {
          const items = [...p.items].sort(
            (a, b) => MADHAB_ORDER.indexOf(madhabOf(a.title_ur) ?? "hanafi") - MADHAB_ORDER.indexOf(madhabOf(b.title_ur) ?? "hanafi"),
          );
          return (
            <section key={p.items[0].slug} className="unit-part" aria-label={d.evidenceTitle}>
              <h2>{d.evidenceTitle}</h2>
              <div className="madhab-grid">
                {items.map((s) => {
                  const mz = madhabOf(s.title_ur);
                  return (
                    <div key={s.slug} id={s.slug} className="madhab-card" data-madhab={mz ?? undefined}>
                      <h3><Link prefetch={false} href={link(lang, book, s.slug)}>{mz ? d.madhab[mz] : sectionTitle(s, lang)}</Link></h3>
                      <SectionBlocks section={s} lang={lang} labels={labels} quotationLabel={quotationLabel} />
                    </div>
                  );
                })}
              </div>
            </section>
          );
        }
        const s = p.s;
        if (s.template === "hurmat") {
          return (
            <section key={s.slug} id={s.slug} className="hurmat-box">
              <h2 className="flex items-center gap-2 text-lg font-bold"><TplChip tpl="hurmat" lang={lang} /> {sectionTitle(s, lang)}</h2>
              <SectionBlocks section={s} lang={lang} labels={labels} quotationLabel={quotationLabel} />
            </section>
          );
        }
        return (
          <section key={s.slug} id={s.slug} className="unit-part">
            <h2><TplChip tpl={s.template} lang={lang} /> {sectionTitle(s, lang)}</h2>
            <SectionBlocks section={s} lang={lang} labels={labels} quotationLabel={quotationLabel} />
          </section>
        );
      })}
    </>
  );
}

/** On a page that is part of a unit: where it belongs, as a link back to the whole unit. */
export function PartOf({ unit, book, lang }: { unit: Unit; book: BookExport; lang: Lang }) {
  return (
    <p className="notice mt-3">
      {m(lang).partOf}{" "}
      <Link prefetch={false} className="font-bold text-accent underline-offset-4 hover:underline" href={link(lang, book, unit.lead.slug)}>
        {sectionTitle(unit.lead, lang)}
      </Link>
    </p>
  );
}

/** Dossier: which امر this is (of how many), and the parts of the امر as a strip of links. */
export function DossierNav({ book, section, lang }: { book: BookExport; section: Section; lang: Lang }) {
  const d = m(lang);
  const lead = section.template === "violation" ? section : violationOf(book, section.slug);
  if (!lead) return null;
  const c = contracts(book).find((x) => x.items.some((i) => i.slug === lead.slug));
  const n = c ? c.items.findIndex((i) => i.slug === lead.slug) + 1 : 0;
  const parts = [lead, ...violationParts(book, lead)].filter((s) => sectionHasLang(s, lang));
  return (
    <nav aria-label={d.inThisItem} className="mt-4 rounded-xl border border-rule bg-paper-2 p-3">
      {c && (
        <p className="mb-2 text-sm text-muted">
          <Link prefetch={false} href={link(lang, book, c.head.slug)} className="hover:text-accent">{sectionTitle(c.head, lang)}</Link>
          {" · "}{d.itemOf(digits(n, lang), digits(c.items.length, lang))}
        </p>
      )}
      {c && (
        <div className="strip mb-2" aria-label={d.itemsTitle(digits(c.items.length, lang))}>
          {c.items.filter((s) => sectionHasLang(s, lang)).map((s, i) => (
            <Link key={s.slug} prefetch={false} href={link(lang, book, s.slug)} aria-current={s.slug === lead.slug ? "true" : undefined} title={sectionTitle(s, lang)}>
              {digits(i + 1, lang)}
            </Link>
          ))}
        </div>
      )}
      {parts.length > 1 && (
        <ol className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {parts.map((s) => (
            <li key={s.slug} className="flex items-center gap-1">
              {s.template && s.template !== "violation" && <TplChip tpl={s.template} lang={lang} />}
              <Link prefetch={false} href={link(lang, book, s.slug)} aria-current={s.slug === section.slug ? "page" : undefined}
                className={s.slug === section.slug ? "font-bold text-accent" : "text-ink-soft hover:text-accent"}>
                {sectionTitle(s, lang)}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </nav>
  );
}

/** Glossary chapter: its terms as cards, each with the definition's opening words. */
export function GlossaryCards({ book, terms, lang }: { book: BookExport; terms: Section[]; lang: Lang }) {
  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2">
      {terms.filter((s) => sectionHasLang(s, lang)).map((s) => (
        <li key={s.slug}>
          <Link prefetch={false} href={link(lang, book, s.slug)} className="card block h-full p-4">
            <span className="block font-bold text-accent">{sectionTitle(s, lang)}</span>
            {lang === "ur" && <span className="mt-1 block text-sm text-ink-soft">{excerpt(s, 140)}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Primer book page: the book's own order as numbered steps with reading time and progress. */
export function PrimerPath({ book, lang, steps: only, intro = true }: { book: BookExport; lang: Lang; steps?: Step[]; intro?: boolean }) {
  const d = m(lang);
  const steps = (only ?? pathSteps(book)).filter(({ step }) => sectionHasLang(step, lang));
  const total = steps.length;
  return (
    <section aria-labelledby="path" className="mt-10">
      <h2 id="path" className="text-2xl font-bold">{d.pathTitle}</h2>
      {intro && <p className="mt-1 text-ink-soft">{d.pathIntro}</p>}
      <ol className="steps mt-6 space-y-3">
        {steps.map(({ step, sections, chapters }, i) => (
          <li key={step.slug} data-step={sections.at(-1)!.slug}>
            <div className="card p-4">
              <Link prefetch={false} href={link(lang, book, step.slug)} className="block hover:text-accent">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-bold">{sectionTitle(step, lang)}</span>
                  <TplChip tpl={step.template} lang={lang} />
                  <span className="done-mark tpl-chip">✓ {d.done}</span>
                </span>
                <span className="mt-1 block text-xs text-muted">
                  {d.stepOf(digits(i + 1, lang), digits(total, lang))} · {d.minutes(digits(minutes(sections), lang))}
                </span>
              </Link>
              {chapters.filter((c) => sectionHasLang(c, lang)).length > 0 && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer text-accent">{d.lessons(digits(chapters.length, lang))}</summary>
                  <ol className="mt-2 space-y-1 border-s border-rule ps-3">
                    {chapters.filter((c) => sectionHasLang(c, lang)).map((c) => (
                      <li key={c.slug} className="flex flex-wrap items-center gap-1">
                        <TplChip tpl={c.template} lang={lang} />
                        <Link prefetch={false} href={link(lang, book, c.slug)} className="text-ink-soft hover:text-accent">{sectionTitle(c, lang)}</Link>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Dossier book page: each contract, its صورت, and its numbered امور. */
export function DossierLanding({ book, lang }: { book: BookExport; lang: Lang }) {
  const d = m(lang);
  return (
    <section className="mt-10 space-y-10">
      <p className="text-ink-soft">{d.dossierIntro}</p>
      {contracts(book).map((c) => (
        <section key={c.head.slug} aria-labelledby={`c-${c.head.slug}`} className="card p-5 md:p-6">
          <h2 id={`c-${c.head.slug}`} className="text-2xl font-bold text-accent">
            <Link prefetch={false} href={link(lang, book, c.head.slug)}>{sectionTitle(c.head, lang)}</Link>
          </h2>
          {c.scenario && sectionHasLang(c.scenario, lang) && (
            <Link prefetch={false} href={link(lang, book, c.scenario.slug)} className="law-box mt-4 block hover:opacity-90">
              <span className="text-sm font-bold">{d.scenario}</span>
              {lang === "ur" && <span className="block text-sm">{excerpt(c.scenario, 220)}</span>}
            </Link>
          )}
          <h3 className="mt-6 font-bold">{d.itemsTitle(digits(c.items.length, lang))}</h3>
          <ol className="steps mt-3 space-y-2">
            {c.items.filter((s) => sectionHasLang(s, lang)).map((s) => {
              const parts = violationParts(book, s);
              return (
                <li key={s.slug}>
                  <Link prefetch={false} href={link(lang, book, s.slug)} className="card block p-3">
                    <span className="block font-bold">{sectionTitle(s, lang)}</span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {[...new Set(parts.map((p) => p.template).filter((t) => t && t !== "term"))].map((t) => (
                        <TplChip key={t} tpl={t} lang={lang} />
                      ))}
                      <span className="text-xs text-muted">· {d.minutes(digits(minutes([s, ...parts]), lang))}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </section>
  );
}

/** URL slug of a part's page (served by the section route; section slugs are s001…, never masala-N). */
export const partSlug = (n: number) => `masala-${n}`;
export const partHref = (lang: Lang, book: BookExport, n: number) => href(lang, `/books/${book.slug}/${partSlug(n)}/`);

/** The label of a part: «مسئلہ ۲ · تکافل», or the introduction's title alone. */
export function partLabel(part: Part, parts: Part[], lang: Lang): string {
  if (!part.masala) return part.title[lang];
  const i = parts.filter((p) => p.masala).indexOf(part) + 1;
  return `${m(lang).masalaNo(digits(i, lang))} · ${part.title[lang]}`;
}

/** Book page of a book read one part at a time: one card per part, each opening the part's own page. */
export function PartsLanding({ book, lang }: { book: BookExport; lang: Lang }) {
  const d = m(lang);
  const parts = bookParts(book);
  return (
    <section aria-labelledby="parts" className="mt-10">
      <h2 id="parts" className="text-2xl font-bold">{d.partsTitle}</h2>
      <p className="mt-1 text-ink-soft">{d.partsIntro}</p>
      <ol className="steps mt-6 grid gap-3 sm:grid-cols-2">
        {parts.map((p) => {
          const shown = p.sections.filter((s) => sectionHasLang(s, lang));
          if (!shown.length) return null;
          return (
            <li key={p.n} data-step={shown.map((s) => s.slug).join(" ")} className={p.masala ? "" : "sm:col-span-2"}>
              <Link prefetch={false} href={partHref(lang, book, p.n)} className="card block h-full p-5 hover:border-accent">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-xl font-bold text-accent">{partLabel(p, parts, lang)}</span>
                  <span className="done-mark tpl-chip">✓ {d.done}</span>
                </span>
                <span className="mt-1 block text-sm text-ink-soft">
                  {shown.filter((s) => !s.parent_slug).slice(0, 3).map((s) => sectionTitle(s, lang)).join(" · ")}
                </span>
                <span className="mt-2 block text-xs text-muted">{d.minutes(digits(minutes(shown), lang))}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
