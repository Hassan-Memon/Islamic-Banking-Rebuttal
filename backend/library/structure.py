"""Turn transcribed pages into an outline of sections and role-tagged blocks.

Pure functions (no database) so the rules can be unit-tested. The markup comes from
docs/TRANSCRIPTION_RULES.md:
  ## heading     → chapter        ### heading → issue (child of the current chapter)
  > paragraph    → quoted text (اقتباس)     <ar>…</ar> paragraph → Arabic evidence
  (reference)    → attached to the previous block as its citation
  ---            → footnotes follow, to the end of the page

The result is a *draft* structure: an editor confirms roles and boundaries in the admin.
"""

import re
from dataclasses import dataclass, field

from library.outline_fix import Sec, toc_continuations

PRINTED_RE = re.compile(r"<!--\s*printed page:\s*(.*?)\s*-->")
COMMENT_RE = re.compile(r"<!--.*?-->")
ORNAMENT_RE = re.compile(r"[﴿﴾«»۞❁✿◆❖]")
MAX_HEADING = 150  # longer "headings" are bold run-in paragraphs, not section titles
TOC_LINE_RE = re.compile(r"[0-9۰-۹٠-٩]\s*$")
REF_RE = re.compile(r"^\((?!\s*[۰-۹0-9]+\s*\))[^()]{2,200}\)\.?$")  # "(بدائع الصنائع ۵/۲۰۷)" but not "(۱)"
AR_SPAN_RE = re.compile(r"<ar>(.*?)</ar>", re.S)


def _mostly_arabic(text: str) -> bool:
    """True when ≥80% of the paragraph is inside <ar> spans (e.g. an Arabic quote plus a short tail)."""
    inside = sum(len(m) for m in AR_SPAN_RE.findall(text))
    total = len(re.sub(r"</?ar>", "", text).strip())
    return total > 0 and inside / total >= 0.8
def _continues(text: str) -> bool:
    """A paragraph ending in a letter, digit or comma did not finish on its page.

    (Checked by character class, not a range: «۔» and «؟» sit inside the Arabic Unicode block.)
    """
    last = re.sub(r"</?ar>|\*\*", "", text).rstrip()[-1:]
    return bool(last) and (last.isalnum() or last in "،,")

TOC_WORDS = ("فہرست", "المحتویات", "فهرس")
ENDORSEMENT_WORDS = ("تقریظ", "تقاریظ")


@dataclass
class DraftBlock:
    role: str
    text: str
    page_from: int
    page_to: int
    cite_ref: str = ""
    # Where the text came from: [(page, paragraph_no, mode)], paragraph_no counting non-empty
    # paragraphs of the page from 1; mode = full | rest (text after a heading line) | boldhead.
    sources: list = field(default_factory=list)
    cite_source: tuple | None = None


@dataclass
class DraftSection:
    title: str
    kind: str
    level: int  # 1 = chapter (##), 2 = issue (###)
    page_from: int
    page_to: int
    blocks: list[DraftBlock] = field(default_factory=list)
    title_source: tuple | None = None  # (page, paragraph_no, "title")


def _clean_title(line: str) -> str:
    title = re.sub(r"</?ar>|\*\*", "", line.lstrip("#")).strip()
    title = ORNAMENT_RE.sub("", title).strip()
    return title.rstrip(":：").strip()


def _kind_for(title: str, level: int) -> str:
    if any(w in title for w in TOC_WORDS):
        return "toc"
    if "ضمیمہ" in title:
        return "appendix"
    return "chapter" if level == 1 else "issue"


def _paragraphs(text: str) -> list[str]:
    """Split on blank lines, re-balancing <ar> spans that a transcriber opened in one paragraph
    and closed several paragraphs later (each paragraph gets its own closed span)."""
    text = PRINTED_RE.sub("", text)
    out, open_ar = [], False
    for p in (p.strip() for p in re.split(r"\n\s*\n", text)):
        if not p:
            continue
        quote = p.startswith(">")
        body = re.sub(r"^>\s?", "", p, flags=re.M) if quote else p
        first_close, first_open = body.find("</ar>"), body.find("<ar>")
        # Opened in an earlier paragraph — or on the previous page (a stray close comes first).
        if (open_ar and not body.startswith("<ar>")) or (first_close != -1 and (first_open == -1 or first_close < first_open)):
            body = "<ar>" + body
        open_ar = body.count("<ar>") > body.count("</ar>")
        if open_ar:
            body += "</ar>"
        out.append("\n".join("> " + ln for ln in body.splitlines()) if quote else body)
    return out


def build_outline(pages: list[tuple[int, str]]) -> list[DraftSection]:
    """pages: [(pdf_page_number, page_text), …] in order → list of draft sections."""
    sections: list[DraftSection] = []
    current: DraftSection | None = None

    def ensure_section(page_no: int) -> DraftSection:
        nonlocal current
        if current is None:
            current = DraftSection("ابتدائیہ", "chapter", 1, page_no, page_no)
            sections.append(current)
        return current

    for page_no, text in pages:
        in_footnotes = False
        first_para_on_page = True
        para_no = 0
        for para in _paragraphs(text):
            uncertain_quote = "<!-- quote? -->" in para
            para = COMMENT_RE.sub("", para).strip()
            if not para:
                continue
            para_no += 1
            mode = "full"

            if para == "---":
                in_footnotes = True
                continue

            heading, _, rest = para.partition("\n")
            if para.startswith("#") and len(_clean_title(heading)) > MAX_HEADING:
                para = f"**{_clean_title(heading)}**" + (f"\n{rest}" if rest else "")
                mode = "boldhead"
            elif para.startswith("#"):
                level = 1 if para.startswith("## ") or para.startswith("# ") else 2
                title = _clean_title(heading)
                current = DraftSection(title, _kind_for(title, level), level, page_no, page_no,
                                       title_source=(page_no, para_no, "title"))
                sections.append(current)
                first_para_on_page = False
                if not rest.strip():
                    continue
                para = rest.strip()
                mode = "rest"

            section = ensure_section(page_no)
            # Text after a table of contents that is not a contents line starts the introduction.
            if section.kind == "toc" and not _is_toc_paragraph(para):
                current = section = DraftSection("ابتدائیہ", "chapter", 1, page_no, page_no)
                sections.append(section)
            section.page_to = page_no

            if in_footnotes:
                section.blocks.append(DraftBlock("note", para, page_no, page_no, sources=[(page_no, para_no, mode)]))
                first_para_on_page = False
                continue

            # Role
            if all(line.startswith(">") for line in para.splitlines()):
                body = "\n".join(re.sub(r"^>\s?", "", ln) for ln in para.splitlines()).strip()
                role = "source"
            else:
                body = para
                if _mostly_arabic(body):
                    role = "arabic"
                elif any(w in section.title for w in ENDORSEMENT_WORDS):
                    role = "endorsement"
                else:
                    role = "review"

            # A bare reference attaches to the evidence just before it.
            plain = ORNAMENT_RE.sub("", body)
            if REF_RE.match(plain) and section.blocks and not section.blocks[-1].cite_ref \
                    and section.blocks[-1].role in ("arabic", "source", "citation"):
                section.blocks[-1].cite_ref = body
                section.blocks[-1].cite_source = (page_no, para_no, mode)
                section.blocks[-1].page_to = page_no
                first_para_on_page = False
                continue

            # Paragraph split by the page break: join it back.
            prev = section.blocks[-1] if section.blocks else None
            if (first_para_on_page and prev and prev.role == role and prev.page_to == page_no - 1
                    and not prev.cite_ref and _continues(prev.text) and not uncertain_quote):
                prev.text = re.sub(r"</ar>\s+<ar>", " ", f"{prev.text} {body}")
                prev.page_to = page_no
                prev.sources.append((page_no, para_no, mode))
            else:
                section.blocks.append(DraftBlock(role, body, page_no, page_no, sources=[(page_no, para_no, mode)]))
            first_para_on_page = False

    # A heading on a contents page («ضمیمہ» over the appendix's entries) starts a section of contents lines.
    drafts = [Sec(str(i), s.title, s.kind, None, [b.text for b in s.blocks]) for i, s in enumerate(sections)]
    for i in toc_continuations(drafts):
        sections[int(i)].kind = "toc"

    # Everything before the table of contents (cover, imprint, notices) is front matter.
    toc_at = next((i for i, s in enumerate(sections) if s.kind == "toc"), None)
    for s in sections[:toc_at or 0]:
        s.kind, s.level = "front", 1
    return sections


def _is_toc_paragraph(para: str) -> bool:
    lines = [ln for ln in para.splitlines() if ln.strip()]
    return bool(lines) and sum(bool(TOC_LINE_RE.search(ln)) or "‥" in ln for ln in lines) >= len(lines) / 2
