import { Fragment, type ReactNode } from "react";
import { arabicDisplay } from "@/lib/normalize";

/**
 * Renders a block's stored text exactly as transcribed. Supported markup:
 *   <ar>…</ar>  Arabic span (Naskh font, lang="ar")      **…**  bold
 *   <gloss>…</gloss>  meaning of an Arabic quote, in a translation (own line, muted)
 *   Markdown tables (| a | b |) inside a block            line breaks within a paragraph
 */

/**
 * Latin-digit runs joined by - / . : (phone numbers, dates, 2-3). In Urdu or Arabic text the bidi
 * algorithm treats digits after a letter as Arabic numbers, which a hyphen does not hold together:
 * "موبائل: 0333-2117851" showed as "2117851-0333". Isolating the run as LTR keeps it as typed.
 */
const LTR_RUN = /[0-9]+(?:[-–/.:][0-9]+)+/g;

function plain(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(LTR_RUN)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(<bdi key={`${keyBase}-n${i++}`} dir="ltr" className="whitespace-nowrap">{m[0]}</bdi>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /<ar>([\s\S]*?)<\/ar>|<gloss>([\s\S]*?)<\/gloss>|\*\*([\s\S]*?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(...plain(text.slice(last, m.index), `${keyBase}-p${i}`));
    if (m[1] !== undefined) {
      out.push(
        <span key={`${keyBase}-ar${i++}`} lang="ar" className="font-arabic">
          {arabicDisplay(m[1])}
        </span>,
      );
    } else if (m[2] !== undefined) {
      out.push(<span key={`${keyBase}-g${i++}`} className="block italic text-ink-soft">{m[2]}</span>);
    } else {
      out.push(<strong key={`${keyBase}-b${i++}`}>{inline(m[3], `${keyBase}-b${i}`)}</strong>);
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(...plain(text.slice(last), `${keyBase}-p${i}`));
  return out;
}

function isTable(lines: string[]) {
  return lines.length >= 2 && lines.every((l) => /^\s*\|.*\|\s*$/.test(l));
}

function Table({ lines }: { lines: string[] }) {
  const rows = lines
    .filter((l) => !/^\s*\|[\s:|-]+\|\s*$/.test(l))
    .map((l) => l.trim().slice(1, -1).split("|").map((c) => c.trim()));
  const [head, ...body] = rows;
  return (
    <div className="my-4 overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>{head.map((c, i) => <th key={i}>{inline(c, `th${i}`)}</th>)}</tr>
        </thead>
        <tbody>
          {body.map((r, ri) => (
            <tr key={ri}>{r.map((c, ci) => <td key={ci}>{inline(c, `td${ri}-${ci}`)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  if (isTable(lines)) return <Table lines={lines} />;
  return (
    <>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {inline(line, `l${i}`)}
        </Fragment>
      ))}
    </>
  );
}
