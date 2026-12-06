"""Find paragraphs that read as a quotation but are not marked as one (shown as جواب on the site).

A suggestion list for an editor, never applied automatically: the author introduces a quotation
with "… لکھتے ہیں:" / "فرماتے ہیں:" and the next paragraph is the quoted text, often opened with ''.
"""

import re

INTRO_RE = re.compile(
    r"(لکھتے ہیں|لکھا ہے|تحریر فرماتے ہیں|فرماتے ہیں|فرمایا|کہتے ہیں|عبارت(?: یہ)? ہے|ملاحظہ (?:ہو|فرمائیں)|درج ہے)\s*[:：]?\s*$"
)
OPENS_QUOTED_RE = re.compile(r"^\s*(''|“|‘‘|\")")


def _plain(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<!--.*?-->|</?ar>|\*\*", "", text)).strip()


def reasons(prev_text: str | None, text: str, role: str) -> list[str]:
    """Why a review paragraph may be an unmarked quotation (empty: no reason)."""
    if role != "review":
        return []
    out = []
    if prev_text and INTRO_RE.search(_plain(prev_text)):
        out.append("follows «… فرماتے ہیں:»")
    if OPENS_QUOTED_RE.match(_plain(text)):
        out.append("opens with quote marks")
    return out


def suspect_ids(blocks) -> dict[int, list[str]]:
    """{block id: reasons} over blocks given in reading order (one section after another)."""
    found: dict[int, list[str]] = {}
    prev = None
    for b in blocks:
        same = prev is not None and prev.section_id == b.section_id
        why = reasons(prev.text_ur if same else None, b.text_ur, b.role)
        if why:
            found[b.id] = why
        prev = b
    return found
