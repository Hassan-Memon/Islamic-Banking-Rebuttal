"""Map page-by-page translation files (books/<slug>/pages/<lang>/p-NNN.md) onto the outline.

The translator keeps the source's paragraphs one-for-one (docs/TRANSLATION_AND_WORD_PROMPT.md;
tools/check_translations.py checks it), so a block's translation is rebuilt from the same
(page, paragraph) positions its Urdu text came from — see DraftBlock.sources. Pure functions.
"""

import re
from dataclasses import dataclass, field

from .structure import COMMENT_RE, DraftSection, _clean_title

GLOSS_RE = re.compile(r"<gloss>(.*?)</gloss>", re.S)


def file_paragraphs(text: str) -> list[str]:
    """Blank-line paragraphs, comments removed, comment-only paragraphs dropped
    (the same numbering as build_outline's paragraph_no and the checker)."""
    out = []
    for p in re.split(r"\n\s*\n", text):
        p = COMMENT_RE.sub("", p).strip()
        if p:
            out.append(p)
    return out


def _piece(para: str, mode: str) -> str:
    first, _, rest = para.partition("\n")
    if mode == "title":
        return _clean_title(first)
    if mode == "rest":
        para = rest.strip()
    elif mode == "boldhead":
        para = f"**{_clean_title(first)}**" + (f"\n{rest.strip()}" if rest.strip() else "")
    lines = para.splitlines()
    if lines and all(ln.startswith(">") for ln in lines):
        para = "\n".join(re.sub(r"^>\s?", "", ln) for ln in lines).strip()
    return para


@dataclass
class Assembled:
    titles: dict[int, str] = field(default_factory=dict)  # section index → title
    blocks: dict[tuple[int, int], str] = field(default_factory=dict)  # (section idx, block idx) → text
    cites: dict[tuple[int, int], str] = field(default_factory=dict)  # translated reference line of a block
    missing_pages: set[int] = field(default_factory=set)
    mismatched_pages: set[int] = field(default_factory=set)


def assemble(outline: list[DraftSection], source_counts: dict[int, int], files: dict[int, str],
             lang: str) -> Assembled:
    """source_counts: page → number of Urdu paragraphs; files: page → translated file text."""
    res = Assembled()
    paras: dict[int, list[str]] = {}
    for page, count in source_counts.items():
        if page not in files:
            res.missing_pages.add(page)
            continue
        p = file_paragraphs(files[page])
        if len(p) != count:
            res.mismatched_pages.add(page)
        else:
            paras[page] = p

    def get(src) -> str | None:
        page, no, mode = src
        return _piece(paras[page][no - 1], mode) if page in paras else None

    for si, sec in enumerate(outline):
        if sec.title_source and (t := get(sec.title_source)):
            res.titles[si] = t
        for bi, block in enumerate(sec.blocks):
            parts = [get(s) for s in block.sources]
            if not parts or any(p is None for p in parts):
                continue
            text = re.sub(r"</ar>\s+<ar>", " ", " ".join(parts)).strip()
            if block.role == "arabic":
                # The Arabic itself is shown as is: English carries only the meaning (gloss), Arabic
                # nothing — but both keep the block's translated reference line (cites, below).
                text = "" if lang == "ar" else " ".join(g.strip() for g in GLOSS_RE.findall(text))
            if text:
                res.blocks[(si, bi)] = text
            if block.cite_source and (cite := get(block.cite_source)):
                res.cites[(si, bi)] = cite.strip()
    return res
