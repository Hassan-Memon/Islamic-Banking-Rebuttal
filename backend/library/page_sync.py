"""Keep page transcriptions in step with edits made to blocks in the admin.

Blocks are built from page text (structure.py), and `build_structure` rebuilds them from scratch,
discarding block-level edits and the translations attached to them. So an editor's fix is made on
the block (keeping its translations) and written back here into the page text (keeping a future
rebuild in agreement): a quoted paragraph (اقتباس) is marked by "> " at the start of each line.

Blocks do not record their paragraph, so the paragraph is found by its text.
"""

import re

from .structure import COMMENT_RE, PRINTED_RE

QUOTE_ROLES = {"source"}


def _norm(text: str) -> str:
    text = re.sub(r"^>\s?", "", text, flags=re.M)
    text = COMMENT_RE.sub("", PRINTED_RE.sub("", text))
    text = re.sub(r"</?ar>|\*\*", "", text)
    return re.sub(r"\s+", " ", text).strip()


def _chunks(page_text: str) -> list[str]:
    return re.split(r"(\n\s*\n)", page_text)  # keeps the separators, so joining restores the page


def _as_quote(chunk: str, quote: bool) -> str:
    lines = chunk.split("\n")
    if quote:
        return "\n".join(ln if ln.startswith(">") or not ln.strip() else f"> {ln}" for ln in lines)
    return "\n".join(re.sub(r"^>\s?", "", ln) for ln in lines)


def find_paragraph(page_text: str, block_text: str, continuation: bool = False) -> int | None:
    """Index (in _chunks) of the paragraph holding a block's text.

    The block's first page holds a paragraph that the block text starts with; a continuation page
    (a block running over a page break) starts with a paragraph that the block text contains.
    """
    want = _norm(block_text)
    if not want:
        return None
    chunks = _chunks(page_text)
    for i in range(0, len(chunks), 2):
        have = _norm(chunks[i])
        if len(have) < 8:
            continue
        if continuation:
            if have[:60] in want:
                return i
        elif want.startswith(have[:60]) or have.startswith(want[:60]):
            return i
    return None


def set_quote(page_text: str, block_text: str, quote: bool, continuation: bool = False) -> str | None:
    """The page text with the block's paragraph marked (or unmarked) as a quotation; None if not found."""
    i = find_paragraph(page_text, block_text, continuation)
    if i is None:
        return None
    chunks = _chunks(page_text)
    chunks[i] = _as_quote(chunks[i], quote)
    return "".join(chunks)


def replace_text(page_text: str, old_block_text: str, new_block_text: str, quote: bool) -> str | None:
    """The page text with the block's paragraph replaced by its edited text; None if not found.
    Only for a block that sits on one page (a split paragraph cannot be re-divided safely)."""
    i = find_paragraph(page_text, old_block_text)
    if i is None:
        return None
    chunks = _chunks(page_text)
    printed = PRINTED_RE.findall(chunks[i])  # keep a printed page-number marker that sat in the paragraph
    chunks[i] = _as_quote(new_block_text.strip() + "".join(printed), quote)
    return "".join(chunks)


def sync_block(block, old_text: str | None = None) -> list[str]:
    """Write a block's role (and, if old_text is given, its edited text) back to its page(s).
    Returns the problems found (empty when every page was updated)."""
    from .models import Page

    problems: list[str] = []
    quote = block.role in QUOTE_ROLES
    first, last = block.page_from, block.page_to or block.page_from
    if not first:
        return ["block has no page number"]
    pages = {p.number: p for p in Page.objects.filter(book=block.section.book, number__range=(first, last))}
    for n in range(first, last + 1):
        page = pages.get(n)
        if page is None:
            problems.append(f"p.{n} not found")
            continue
        if old_text is not None and old_text != block.text_ur:
            if first != last:
                problems.append("text spans a page break: edit it on the page itself")
                break
            new = replace_text(page.text, old_text, block.text_ur, quote)
        else:
            new = set_quote(page.text, block.text_ur, quote, continuation=n != first)
        if new is None:
            problems.append(f"paragraph not found on p.{n}")
        elif new != page.text:
            page.text = new
            page.save()
    return problems
