"""Corrections to a book's outline that the transcription's heading levels cannot express.

Pure functions (no database), used by `build_structure` for new outlines and by the `fix_outline`
command for books already published (it changes only `kind` and `parent`, so blocks and their
translations stay). Every rule reads the book's own numbering; none guesses from meaning.

1. Contents continued under a heading. A printed contents page can carry its own heading («ضمیمہ»
   over the appendix's entries). That heading starts a section whose text is only contents lines:
   it is contents (`toc`), not an appendix.
2. A numbered list continued at the wrong level. «تمہیدی باتیں» has «(۱) …» as a sub-heading, then
   «۲ …» to «۶ …» as top-level headings: points that continue a parent's numbering join the parent.
3. Numbered مسائل. Top-level «(۱) …», «(۲) …» in an unbroken series from 1 are the book's main
   مسائل. A top-level heading between «(k)» and «(k+1)» belongs to «(k)». After the last one the
   book does not say where its discussion ends, so the caller names the first heading that is no
   longer part of it (`end`); without it, the last مسئلہ takes nothing.
4. An appendix's title page. An `appendix` heading with no text of its own («ضمیمہ» on a page by
   itself) is a part title: the top-level sections after it, to the end of the book, are its sections.
"""

import re
from dataclasses import dataclass, field

TOC_LINE_RE = re.compile(r"[0-9۰-۹٠-٩]\s*$")
PAREN_NUMBER_RE = re.compile(r"^\s*\(\s*([۰-۹٠-٩0-9]+)\s*\)")
POINT_NUMBER_RE = re.compile(r"^\s*\(?\s*([۰-۹٠-٩0-9]+)\s*\)?\s+\S")
_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")
# Not part of the reading text: never nested, never a parent here.
OUTSIDE = ("front", "toc", "appendix")


@dataclass
class Sec:
    slug: str
    title: str
    kind: str
    parent: str | None
    texts: list[str] = field(default_factory=list)  # block texts, in order


def is_toc_text(text: str) -> bool:
    """Contents lines: at least half the lines end in a page number or carry the «‥» leader."""
    lines = [ln for ln in text.splitlines() if ln.strip()]
    return bool(lines) and sum(bool(TOC_LINE_RE.search(ln)) or "‥" in ln for ln in lines) >= len(lines) / 2


def _number(regex: re.Pattern, title: str) -> int | None:
    m = regex.match(title)
    return int(m.group(1).translate(_DIGITS)) if m else None


def toc_continuations(secs: list[Sec]) -> list[str]:
    """Rule 1: slugs of sections that continue the contents."""
    out, prev_toc = [], False
    for s in secs:
        if s.kind == "toc":
            prev_toc = True
        elif prev_toc and s.texts and all(is_toc_text(t) for t in s.texts):
            out.append(s.slug)
        else:
            prev_toc = False
    return out


def new_parents(secs: list[Sec], end: str | None = None) -> dict[str, str]:
    """Rules 2 to 4: {slug: new parent slug} for top-level sections that belong under another.

    `secs` in reading order, with rule 1 already applied to their kinds.
    """
    moves: dict[str, str] = {}
    children: dict[str, list[Sec]] = {}
    for s in secs:
        if s.parent:
            children.setdefault(s.parent, []).append(s)
    roots = [s for s in secs if not s.parent and s.kind not in OUTSIDE]

    # Rule 2: a parent whose last sub-heading is point k takes the top-level points k+1, k+2 … after it.
    for i, r in enumerate(roots):
        kids = children.get(r.slug, [])
        want = _number(POINT_NUMBER_RE, kids[-1].title) if kids else None
        if want is None:
            continue
        for nxt in roots[i + 1:]:
            if _number(POINT_NUMBER_RE, nxt.title) != want + 1 or nxt.slug in moves:
                break
            moves[nxt.slug] = r.slug
            want += 1
    roots = [r for r in roots if r.slug not in moves]

    # Rule 4 (independent of the مسائل): sections after an appendix title page belong to it.
    for i, s in enumerate(secs):
        if s.kind == "appendix" and not s.parent and not any(t.strip() for t in s.texts):
            for later in secs[i + 1:]:
                if not later.parent and later.kind not in OUTSIDE and later.slug not in moves:
                    moves[later.slug] = s.slug
            break
    roots = [r for r in roots if r.slug not in moves]

    # Rule 3: the numbered مسائل take the headings up to the next one.
    marks, want = [], 1
    for i, r in enumerate(roots):
        if _number(PAREN_NUMBER_RE, r.title) == want:
            marks.append(i)
            want += 1
    if len(marks) < 2:
        return moves
    end_at = next((i for i, r in enumerate(roots) if r.slug == end), None)
    for n, start in enumerate(marks):
        stop = marks[n + 1] if n + 1 < len(marks) else (end_at if end_at is not None and end_at > start else start + 1)
        for r in roots[start + 1:stop]:
            moves[r.slug] = roots[start].slug
    return moves
