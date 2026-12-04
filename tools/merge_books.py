"""Merge per-page transcriptions into one book.md per book and write EXTRACTION_REPORT.md.

Usage:  python -I tools/merge_books.py
"""
import re
from pathlib import Path

BOOKS_DIR = Path(__file__).resolve().parent.parent / "books"
BOOKS = {
    "ghair-soodi-bankari-munsifana-jaiza-2": "«غیر سودی بینکاری» ایک منصفانہ علمی جائزہ",
    "chaar-masail": "چار مسائل",
    "ijara-bunukiya": "اجارہ بنوکیہ",
}
PRINTED = re.compile(r"<!--\s*printed page:\s*(.*?)\s*-->")


def merge(slug: str, title: str) -> dict:
    book = BOOKS_DIR / slug
    scans = sorted(book.glob("scans/p-*.png"))
    total = len(scans)
    parts, missing, doubts, unreadable, quote_q, tables, blank = [], [], [], [], [], [], []
    for n in range(1, total + 1):
        f = book / "pages" / f"p-{n:03d}.md"
        if not f.exists():
            missing.append(n)
            continue
        text = f.read_text(encoding="utf-8").strip()
        m = PRINTED.search(text)
        printed = m.group(1) if m else "?"
        body = PRINTED.sub("", text).strip()
        if (c := body.count("[?]")):
            doubts.append((n, printed, c))
        if "[ناخوانا]" in body:
            unreadable.append(n)
        if "<!-- quote? -->" in body:
            quote_q.append(n)
        if "[چارٹ" in body or re.search(r"^\|.*\|$", body, re.M):
            tables.append(n)
        if body == "[خالی صفحہ]":
            blank.append(n)
        parts.append(f"<!-- pdf page {n} · printed {printed} -->\n\n{body}\n")
    (book / "book.md").write_text(f"# {title}\n\n" + "\n".join(parts), encoding="utf-8")
    return dict(slug=slug, title=title, total=total, done=total - len(missing), missing=missing,
                doubts=doubts, unreadable=unreadable, quote_q=quote_q, tables=tables, blank=blank)


def report(r: dict) -> str:
    fmt = lambda xs: ", ".join(map(str, xs)) or "none"
    lines = [f"## {r['title']}  (`{r['slug']}`)", "",
             f"- Pages transcribed: **{r['done']} / {r['total']}**",
             f"- Missing pages: {fmt(r['missing'])}",
             f"- Pages with `[?]` doubt marks: {len(r['doubts'])} "
             f"(total marks: {sum(c for *_, c in r['doubts'])})"]
    if r["doubts"]:
        lines.append("  - " + "; ".join(f"pdf {n} (printed {p}): {c}" for n, p, c in r["doubts"]))
    lines += [f"- Unreadable stretches `[ناخوانا]`: {fmt(r['unreadable'])}",
              f"- Unsure quotation boundaries `quote?`: {fmt(r['quote_q'])}",
              f"- Pages with tables/charts: {fmt(r['tables'])}",
              f"- Blank pages: {fmt(r['blank'])}", ""]
    return "\n".join(lines)


if __name__ == "__main__":
    results = [merge(s, t) for s, t in BOOKS.items()]
    out = ["# Extraction report", "",
           "Draft transcriptions made by reading the scans with Claude (vision). Not yet proofread.",
           "Proofread every page against `scans/p-NNN.png` before publishing; check the items below first.", ""]
    out += [report(r) for r in results]
    (BOOKS_DIR.parent / "docs" / "EXTRACTION_REPORT.md").write_text("\n".join(out), encoding="utf-8")
    for r in results:
        print(f"{r['slug']}: {r['done']}/{r['total']} missing={r['missing']}")
