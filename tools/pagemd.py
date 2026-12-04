"""Parse one page file (books/<slug>/pages[/<lang>]/p-NNN.md) into typed blocks and inline runs.

Shared by tools/build_docx.py. The markup is defined in docs/TRANSCRIPTION_RULES.md; translations
add <gloss>…</gloss>. Pure functions, no I/O beyond what the caller passes in.
"""

import re
from dataclasses import dataclass, field

COMMENT_RE = re.compile(r"<!--.*?-->", re.S)
PRINTED_RE = re.compile(r"<!--\s*printed page:\s*(.*?)\s*-->")
TOC_SEP = "‥"
DOUBT_RE = re.compile(r"\[\?\]|\[ناخوانا\]|\[illegible\]|\[غير مقروء\]")


@dataclass
class Run:
    text: str
    arabic: bool = False   # inside <ar>…</ar>
    bold: bool = False
    gloss: bool = False    # inside <gloss>…</gloss>
    doubt: bool = False    # a [?] / [ناخوانا] mark
    br: bool = False       # a line break (text is empty)


@dataclass
class Block:
    kind: str              # h2 h3 text quote ref list toc table rule note chart blank
    runs: list[Run] = field(default_factory=list)
    rows: list[list[list[Run]]] = field(default_factory=list)   # tables only
    all_arabic: bool = False   # the paragraph is (almost) only an <ar> span


@dataclass
class Page:
    printed: str           # printed page number as printed, or "" when none
    blocks: list[Block]
    blank: bool = False


def printed_number(text: str) -> str:
    m = PRINTED_RE.search(text)
    if not m or m.group(1).strip().lower() == "none":
        return ""
    return m.group(1).strip()


def inline(text: str) -> list[Run]:
    """<ar>, <gloss>, **bold**, doubt marks and line breaks → runs."""
    runs: list[Run] = []
    state = {"arabic": False, "bold": False, "gloss": False}
    token = re.compile(r"(<ar>|</ar>|<gloss>|</gloss>|\*\*|\n|\[\?\]|\[ناخوانا\]|\[illegible\]|\[غير مقروء\])")
    for piece in token.split(text):
        if not piece:
            continue
        if piece == "<ar>":
            state["arabic"] = True
        elif piece == "</ar>":
            state["arabic"] = False
        elif piece == "<gloss>":
            state["gloss"] = True
        elif piece == "</gloss>":
            state["gloss"] = False
        elif piece == "**":
            state["bold"] = not state["bold"]
        elif piece == "\n":
            runs.append(Run("", br=True))
        elif DOUBT_RE.fullmatch(piece):
            runs.append(Run(piece, doubt=True, **state))
        else:
            runs.append(Run(piece, **state))
    return runs


def _strip_quote(body: str) -> str:
    return "\n".join(re.sub(r"^>\s?", "", ln) for ln in body.splitlines())


def _is_all_arabic(body: str) -> bool:
    rest = re.sub(r"<ar>.*?</ar>", "", body, flags=re.S)
    rest = re.sub(r"\(.*?\)", "", rest)          # a trailing reference does not count
    rest = re.sub(r"<gloss>.*?</gloss>", "", rest, flags=re.S)
    return "<ar>" in body and len(rest.strip(" .،,\n>")) < 3


def parse_page(text: str) -> Page:
    printed = printed_number(text)
    blocks: list[Block] = []
    after_rule = False
    for para in re.split(r"\n\s*\n", text):
        body = COMMENT_RE.sub("", para).strip()
        if not body:
            continue
        if body in ("[خالی صفحہ]", "[blank page]", "[صفحة فارغة]"):
            blocks.append(Block("blank"))
            continue
        lines = body.splitlines()
        first = lines[0]
        if body == "---":
            blocks.append(Block("rule"))
            after_rule = True
            continue
        if m := re.match(r"(#{2,3})\s+(.*)", first, re.S):
            kind = "h2" if len(m.group(1)) == 2 else "h3"
            blocks.append(Block(kind, inline("\n".join([m.group(2)] + lines[1:]))))
            continue
        if all(ln.startswith(">") for ln in lines):
            inner = _strip_quote(body)
            blocks.append(Block("quote", inline(inner), all_arabic=_is_all_arabic(inner)))
            continue
        if first.startswith("|"):
            rows = []
            for ln in lines:
                cells = [c.strip() for c in ln.strip().strip("|").split("|")]
                if all(re.fullmatch(r":?-{2,}:?", c) for c in cells if c):
                    continue
                rows.append([inline(c) for c in cells])
            blocks.append(Block("table", rows=rows))
            continue
        if all(ln.startswith("- ") for ln in lines):
            for ln in lines:
                blocks.append(Block("list", inline(ln[2:])))
            continue
        if TOC_SEP in body and all(TOC_SEP in ln for ln in lines if ln.strip()):
            for ln in lines:
                blocks.append(Block("toc", inline(ln)))
            continue
        if re.fullmatch(r"\[(چارٹ|chart|مخطط)[:：].*\]", body, re.S):
            blocks.append(Block("chart", inline(body)))
            continue
        if len(lines) == 1 and re.fullmatch(r"\(.*\)", body) and "<ar>" not in body:
            blocks.append(Block("ref", inline(body)))
            continue
        kind = "note" if after_rule else "text"
        blocks.append(Block(kind, inline(body), all_arabic=_is_all_arabic(body)))
    blank = len(blocks) == 1 and blocks[0].kind == "blank"
    return Page(printed, [b for b in blocks if b.kind != "blank"], blank)


def plain_words(text: str) -> list[str]:
    """Visible words of a page file, for locating it in a render (markup and comments removed)."""
    t = COMMENT_RE.sub("", text)
    t = re.sub(r"</?(ar|gloss)>|\*\*|^#+\s|^>\s?|^- |\|", " ", t, flags=re.M)
    return t.split()
