"""Build a page-locked Word file for one book and one language.

    uv run --no-project --with python-docx --with pymupdf --with pywin32 \
        python tools/build_docx.py <slug> [--lang ur|ar|en] [--protect] [--pages 1-20] [--no-word]

Writes books/<slug>/deliver/<slug>-<lang>.docx (+ .pdf, page-map-<lang>.json, docx-fit-<lang>.json).
Source: books/<slug>/pages/p-NNN.md (ur) or books/<slug>/pages/<lang>/p-NNN.md. Never edits them.

How the pages are locked (docs/TRANSLATION_MASTER_PLAN.md §6):
  * every book page is its own Word section (next-page break), so text can never flow into the
    next book page;
  * the footer label is written by the script ({IF {SECTIONPAGES} > 1 "14-{PAGE \\* ALPHABETIC}" "14"}),
    so page 14 is labelled 14 whatever happens before it, and an overfull page shows 14-A, 14-B;
  * exact line spacing, no widow/orphan control, no keep-with-next, fonts embedded on save;
  * Urdu: every page is fitted onto exactly one sheet with headroom (shrinking only that page);
    Arabic/English: one constant size, overflow goes to N-B, N-C.
The Word pass (measure, fit, embed fonts, PDF) needs Microsoft Word on Windows; --no-word skips it.
"""

import argparse
import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Length, Mm

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pagemd import Block, Page, Run, parse_page  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent

URDU_DIGITS = "۰۱۲۳۴۵۶۷۸۹"
ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩"
LATIN_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9@._:/\-+&'’ ]*[A-Za-z0-9]|[A-Za-z0-9]")
ARSCRIPT = "؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿"
ARSCRIPT_RE = re.compile(f"[{ARSCRIPT}](?:[{ARSCRIPT}\\s«»().,:؛،\\-]*[{ARSCRIPT}])?")


@dataclass
class LangCfg:
    code: str
    rtl: bool
    font: str           # body font
    ar_font: str        # font for <ar> spans
    latin_font: str     # font for Latin chunks inside RTL text
    size: float         # base size, pt
    ar_ratio: float     # <ar> size relative to body
    line: float         # exact line height = size × line
    space: float        # space after a paragraph, pt
    bidi_lang: str
    digits: str
    fit: bool           # Urdu: force one sheet per page
    headroom: float     # Urdu: max fill of the text area


LANGS = {
    "ur": LangCfg("ur", True, "Jameel Noori Nastaleeq", "Traditional Arabic", "Times New Roman",
                  17, 1.0, 1.75, 3, "ur-PK", URDU_DIGITS, True, 0.93),
    "ar": LangCfg("ar", True, "Traditional Arabic", "Traditional Arabic", "Times New Roman",
                  16, 1.0, 1.4, 4, "ar-SA", ARABIC_DIGITS, False, 1.0),
    "en": LangCfg("en", False, "Cambria", "Traditional Arabic", "Cambria",
                  11.5, 1.35, 1.4, 4, "ar-SA", "0123456789", False, 1.0),
}

PAGE_W, PAGE_H = Mm(210), Mm(297)          # the source PDFs are A4
MARGIN, HEADER_D, FOOTER_D = Mm(18), Mm(9), Mm(9)
TEXT_W = Length(PAGE_W - 2 * MARGIN)
MIN_SIZE, MIN_LINE, STEP = 11, 1.45, 0.5

# Inside <ar> spans the transcription sometimes used Urdu letter forms (ہ ھ ۃ ک). Naskh fonts draw
# them in their Urdu shapes, unlike the printed book. For display only, they are shown with the
# Arabic letters that have the same printed shape. ی is kept: Indo-Pak Arabic prints it that way.
AR_DISPLAY = str.maketrans({"ہ": "ه", "ھ": "ه", "ۃ": "ة", "ک": "ك"})


# ── small XML helpers ──────────────────────────────────────────────────

def el(tag: str, **attrs) -> OxmlElement:
    e = OxmlElement(tag)
    for k, v in attrs.items():
        e.set(qn("w:" + k), str(v))
    return e


def twips(pt: float) -> int:
    return int(round(pt * 20))


def to_digits(s: str, digits: str) -> str:
    out = []
    for ch in s:
        if ch in URDU_DIGITS:
            ch = digits[URDU_DIGITS.index(ch)]
        elif ch in ARABIC_DIGITS:
            ch = digits[ARABIC_DIGITS.index(ch)]
        elif ch.isascii() and ch.isdigit():
            ch = digits[int(ch)]
        out.append(ch)
    return "".join(out)


# ── runs ───────────────────────────────────────────────────────────────

def run_el(text: str, *, font: str, size: float, rtl: bool, cfg: LangCfg, bold=False,
           italic=False, color: str | None = None, highlight=False) -> OxmlElement:
    r = el("w:r")
    rpr = el("w:rPr")
    rpr.append(el("w:rFonts", ascii=font, hAnsi=font, cs=font, eastAsia=font))
    if bold:
        rpr.append(el("w:b"))
        rpr.append(el("w:bCs"))
    if italic:
        rpr.append(el("w:i"))
        rpr.append(el("w:iCs"))
    if color:
        rpr.append(el("w:color", val=color))
    rpr.append(el("w:sz", val=int(round(size * 2))))
    rpr.append(el("w:szCs", val=int(round(size * 2))))
    if highlight:
        rpr.append(el("w:highlight", val="yellow"))
    if rtl:
        rpr.append(el("w:rtl"))
    rpr.append(el("w:lang", val="en-GB", bidi=cfg.bidi_lang))
    r.append(rpr)
    t = el("w:t")
    t.text = text
    t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    r.append(t)
    return r


def split_script(text: str, cfg: LangCfg) -> list[tuple[str, bool]]:
    """(chunk, is_rtl) pieces: Latin chunks in RTL text, Arabic-script chunks in English text."""
    pat = LATIN_RE if cfg.rtl else ARSCRIPT_RE
    out, pos = [], 0
    for m in pat.finditer(text):
        if m.start() > pos:
            out.append((text[pos:m.start()], cfg.rtl))
        out.append((m.group(), not cfg.rtl))
        pos = m.end()
    if pos < len(text):
        out.append((text[pos:], cfg.rtl))
    return out


def add_runs(p, runs: list[Run], cfg: LangCfg, size: float, *, bold=False, italic=False,
             color=None, scale=1.0):
    for r in runs:
        if r.br:
            br_r = el("w:r")
            br_r.append(el("w:br"))
            p.append(br_r)
            continue
        b = bold or r.bold
        if r.arabic:
            font, sz = cfg.ar_font, size * scale * cfg.ar_ratio
            # in the Arabic file the quoted evidences are set bold, apart from the translation
            p.append(run_el(r.text.translate(AR_DISPLAY), font=font, size=sz, rtl=True, cfg=cfg,
                            bold=b or cfg.code == "ar", italic=False, color=color, highlight=r.doubt))
            continue
        it = italic or r.gloss
        sz = size * scale * (0.92 if r.gloss else 1.0)
        for chunk, rtl in split_script(r.text, cfg):
            if rtl and not cfg.rtl:          # Arabic script inside English text
                font, csz = cfg.ar_font, sz * cfg.ar_ratio
            elif not rtl and cfg.rtl:        # Latin inside Urdu/Arabic text
                font, csz = cfg.latin_font, sz * 0.8
            else:
                font, csz = cfg.font, sz
            p.append(run_el(chunk, font=font, size=csz, rtl=rtl, cfg=cfg, bold=b, italic=it,
                            color=color, highlight=r.doubt))


# ── paragraphs ─────────────────────────────────────────────────────────

def para_el(cfg: LangCfg, *, style: str | None = None, jc="both", line_pt: float, before=0.0,
            after=0.0, ind_start=0.0, ind_end=0.0, border_start=False, shade: str | None = None,
            top_rule=False, tabs: list[tuple[str, int, str]] | None = None,
            rtl: bool | None = None) -> OxmlElement:
    rtl = cfg.rtl if rtl is None else rtl
    p = el("w:p")
    ppr = el("w:pPr")
    if style:
        ppr.append(el("w:pStyle", val=style))
    ppr.append(el("w:keepNext", val=0))
    ppr.append(el("w:keepLines", val=0))
    ppr.append(el("w:widowControl", val=0))
    if border_start or top_rule:
        bdr = el("w:pBdr")
        if top_rule:
            bdr.append(el("w:top", val="single", sz=4, space=1, color="808080"))
        if border_start:
            side = "w:right" if rtl else "w:left"
            bdr.append(el(side, val="single", sz=12, space=6, color="7F7F7F"))
        ppr.append(bdr)
    if shade:
        ppr.append(el("w:shd", val="clear", color="auto", fill=shade))
    if tabs:
        t = el("w:tabs")
        for val, pos, leader in tabs:
            t.append(el("w:tab", val=val, pos=pos, leader=leader))
        ppr.append(t)
    ppr.append(el("w:suppressAutoHyphens"))
    if rtl:
        ppr.append(el("w:bidi"))
    ppr.append(el("w:spacing", before=twips(before), after=twips(after), line=twips(line_pt),
                  lineRule="exact"))
    if ind_start or ind_end:
        ppr.append(el("w:ind", start=twips(ind_start), end=twips(ind_end)))
    ppr.append(el("w:jc", val=jc))
    p.append(ppr)
    return p


def block_els(b: Block, cfg: LangCfg, fit: dict, front=False) -> list[OxmlElement]:
    """front: a page without a printed number (cover, title, imprint) — plain text is centred."""
    s, line, sp = fit["size"], fit["line"], fit["space"]
    lp = s * line
    ar_lp = s * cfg.ar_ratio * 1.25 if cfg.rtl and cfg.code == "ur" else lp
    k = b.kind
    if k in ("h2", "h3"):
        scale = 1.3 if k == "h2" else 1.12
        p = para_el(cfg, style="Heading1" if k == "h2" else "Heading2", jc="center",
                    line_pt=lp * scale, before=sp * 1.5, after=sp * 1.5)
        add_runs(p, b.runs, cfg, s, bold=True, scale=scale)
        return [p]
    if b.all_arabic and not cfg.rtl and k in ("text", "quote"):
        return evidence_els(b, cfg, s, ar_lp, lp, sp, quote=(k == "quote"))
    if k == "quote":
        p = para_el(cfg, style="Quote", jc="both", line_pt=ar_lp if b.all_arabic else lp,
                    after=sp, ind_start=14, ind_end=10, border_start=True, shade="F2F2F2")
        add_runs(p, b.runs, cfg, s)
        return [p]
    if k == "ref":
        p = para_el(cfg, jc="end", line_pt=lp * 0.85, after=sp)
        add_runs(p, b.runs, cfg, s * 0.85, color="595959")
        return [p]
    if k == "list":
        p = para_el(cfg, jc="start", line_pt=lp, after=0, ind_start=12)
        add_runs(p, [Run("• ")] + b.runs, cfg, s)
        return [p]
    if k == "toc":
        p = para_el(cfg, jc="start", line_pt=lp, after=0,
                    tabs=[("end", int(TEXT_W.pt * 20) - 10, "dot")])
        runs: list[Run] = []
        for r in b.runs:
            if "‥" in r.text and not r.br:
                left, _, right = r.text.partition("‥")
                runs += [Run(left.rstrip(), bold=r.bold), Run("\t"), Run(right.lstrip(), bold=r.bold)]
            else:
                runs.append(r)
        for r in runs:
            if r.text == "\t":
                tr = el("w:r")
                tr.append(el("w:tab"))
                p.append(tr)
            else:
                add_runs(p, [r], cfg, s)
        return [p]
    if k == "chart":
        p = para_el(cfg, jc="center", line_pt=lp * 0.9, after=sp, shade="F7F7F7")
        add_runs(p, b.runs, cfg, s * 0.85, italic=True, color="595959")
        return [p]
    if k == "rule":
        return [para_el(cfg, jc="start", line_pt=6, before=sp, after=0, top_rule=True,
                        ind_end=TEXT_W.pt * 0.6)]
    if k == "note":
        p = para_el(cfg, jc="both", line_pt=lp * 0.85, after=sp * 0.5)
        add_runs(p, b.runs, cfg, s * 0.85)
        return [p]
    if k == "table":
        return [table_el(b, cfg, s, lp), para_el(cfg, line_pt=4)]
    p = para_el(cfg, jc="center" if front else "both", line_pt=ar_lp if b.all_arabic else lp, after=sp)
    add_runs(p, b.runs, cfg, s)
    return [p]


def evidence_els(b: Block, cfg: LangCfg, s: float, ar_lp: float, lp: float, sp: float,
                 quote: bool) -> list[OxmlElement]:
    """English file: an Arabic evidence paragraph is shown as a right-to-left Arabic paragraph,
    followed by a left-to-right one with its reference and <gloss> (one paragraph in the .md)."""
    ar_runs = [r for r in b.runs if r.arabic]
    rest = [r for r in b.runs if not r.arabic]
    while rest and (rest[0].br or not rest[0].text.strip()):
        rest.pop(0)
    if rest:
        rest[0] = Run(rest[0].text.lstrip(), bold=rest[0].bold, gloss=rest[0].gloss, doubt=rest[0].doubt)
    box = dict(ind_start=14, ind_end=10, border_start=True, shade="F2F2F2") if quote else {}
    p1 = para_el(cfg, style="Quote" if quote else None, jc="both", line_pt=ar_lp * 1.1,
                 after=2 if rest else sp, rtl=True, **box)
    add_runs(p1, ar_runs, cfg, s)
    out = [p1]
    if rest:
        p2 = para_el(cfg, style="Quote" if quote else None, jc="both", line_pt=lp, after=sp, **box)
        add_runs(p2, rest, cfg, s)
        out.append(p2)
    return out


def table_el(b: Block, cfg: LangCfg, s: float, lp: float) -> OxmlElement:
    ncols = max(len(r) for r in b.rows)
    tbl = el("w:tbl")
    tpr = el("w:tblPr")
    if cfg.rtl:
        tpr.append(el("w:bidiVisual"))
    tpr.append(el("w:tblW", w=0, type="auto"))
    tpr.append(el("w:jc", val="center"))
    borders = el("w:tblBorders")
    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
        borders.append(el("w:" + side, val="single", sz=4, space=0, color="808080"))
    tpr.append(borders)
    tpr.append(el("w:tblCellMar"))
    tbl.append(tpr)
    grid = el("w:tblGrid")
    for _ in range(ncols):
        grid.append(el("w:gridCol", w=1800))
    tbl.append(grid)
    for i, row in enumerate(b.rows):
        tr = el("w:tr")
        trpr = el("w:trPr")
        trpr.append(el("w:cantSplit", val=0))
        tr.append(trpr)
        for c in range(ncols):
            tc = el("w:tc")
            tcpr = el("w:tcPr")
            tcpr.append(el("w:tcW", w=1800, type="dxa"))
            tc.append(tcpr)
            p = para_el(cfg, jc="center", line_pt=lp * 0.8)
            add_runs(p, row[c] if c < len(row) else [], cfg, s * 0.85, bold=(i == 0))
            tc.append(p)
            tr.append(tc)
        tbl.append(tr)
    return tbl


# ── header / footer ────────────────────────────────────────────────────

def fld_char(kind: str) -> OxmlElement:
    r = el("w:r")
    r.append(el("w:fldChar", fldCharType=kind))
    return r


def instr_el(text: str) -> OxmlElement:
    r = el("w:r")
    t = el("w:instrText")
    t.text = text
    t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    r.append(t)
    return r


def label_runs(label: str, cfg: LangCfg, size: float) -> list[OxmlElement]:
    """{ IF { SECTIONPAGES } > 1 "L-{ PAGE \\* ALPHABETIC }" "L" } — L, or L-A / L-B … on overflow."""
    def txt(t):
        return run_el(t, font=cfg.font, size=size, rtl=cfg.rtl, cfg=cfg)
    out = [fld_char("begin"), instr_el(" IF "),
           fld_char("begin"), instr_el(" SECTIONPAGES "), fld_char("separate"), txt("1"),
           fld_char("end"),
           instr_el(f' > 1 "{label}-'),
           fld_char("begin"), instr_el(" PAGE \\* ALPHABETIC "), fld_char("separate"), txt("A"),
           fld_char("end"),
           instr_el(f'" "{label}" '), fld_char("separate"), txt(label), fld_char("end")]
    return out


def set_header_footer(section, page_no: int, printed: str, title: str, cfg: LangCfg):
    label = to_digits(printed, cfg.digits) if printed else "[" + to_digits(str(page_no), cfg.digits) + "]"
    footer = section.footer
    footer.is_linked_to_previous = False
    fp = footer.paragraphs[0]._p
    for child in list(fp):
        fp.remove(child)
    ppr = para_el(cfg, jc="center", line_pt=14)[0]
    fp.append(ppr)
    for r in label_runs(label, cfg, 11):
        fp.append(r)
    fp.append(run_el(f"   p-{page_no:03d}", font="Times New Roman", size=6.5, rtl=False, cfg=cfg,
                     color="A6A6A6"))
    header = section.header
    header.is_linked_to_previous = False
    hp = header.paragraphs[0]._p
    for child in list(hp):
        hp.remove(child)
    hp.append(para_el(cfg, jc="center", line_pt=14, top_rule=False)[0])
    if printed and title:
        hp.append(run_el(title, font=cfg.font, size=9, rtl=cfg.rtl, cfg=cfg, color="7F7F7F"))


# ── document ───────────────────────────────────────────────────────────

def sect_pr(cfg: LangCfg) -> OxmlElement:
    s = el("w:sectPr")
    s.append(el("w:type", val="nextPage"))
    s.append(el("w:pgSz", w=int(PAGE_W.twips), h=int(PAGE_H.twips)))
    s.append(el("w:pgMar", top=int(MARGIN.twips), right=int(MARGIN.twips), bottom=int(MARGIN.twips),
                left=int(MARGIN.twips), header=int(HEADER_D.twips), footer=int(FOOTER_D.twips),
                gutter=0))
    s.append(el("w:pgNumType", start=1))
    s.append(el("w:cols", space=720))
    if cfg.rtl:
        s.append(el("w:bidi"))
    s.append(el("w:docGrid", linePitch=360))
    return s


def prepare_styles(doc, cfg: LangCfg):
    styles = doc.styles
    for name in ("Normal", "Heading 1", "Heading 2", "Quote"):
        st = styles[name]
        st.font.color.rgb = None
        rpr = st.element.get_or_add_rPr()
        for tag in ("w:rFonts", "w:color", "w:i", "w:iCs"):
            for e in rpr.findall(qn(tag)):
                rpr.remove(e)
        rpr.insert(0, el("w:rFonts", ascii=cfg.font, hAnsi=cfg.font, cs=cfg.font, eastAsia=cfg.font))
        rpr.append(el("w:color", val="000000"))
        ppr = st.element.get_or_add_pPr()
        for tag in ("w:keepNext", "w:keepLines", "w:widowControl", "w:pBdr", "w:ind"):
            for e in ppr.findall(qn(tag)):
                ppr.remove(e)
        ppr.insert(0, el("w:widowControl", val=0))
        st.element.set(qn("w:customStyle"), "0")


def prepare_settings(doc, protect: bool):
    s = doc.settings.element
    for tag in ("w:attachedTemplate", "w:autoHyphenation", "w:embedTrueTypeFonts",
                "w:documentProtection", "w:updateFields"):
        for e in s.findall(qn(tag)):
            s.remove(e)
    first = s[0] if len(s) else None
    extras = []
    if protect:
        extras.append(el("w:documentProtection", edit="comments", enforcement=1))
    extras.append(el("w:embedTrueTypeFonts"))
    for e in reversed(extras):
        if first is not None:
            first.addprevious(e)
        else:
            s.append(e)
    compat = s.find(qn("w:compat"))
    if compat is None:
        compat = el("w:compat")
        s.append(compat)
    if compat.find(qn("w:doNotExpandShiftReturn")) is None:
        compat.insert(0, el("w:doNotExpandShiftReturn"))


def load_pages(slug: str, lang: str, pages: str | None) -> list[tuple[int, Page]]:
    folder = ROOT / "books" / slug / "pages"
    src = sorted(folder.glob("p-[0-9][0-9][0-9].md"))
    if pages:
        wanted = set()
        for part in pages.split(","):
            lo, _, hi = part.partition("-")
            wanted.update(range(int(lo), int(hi or lo) + 1))
        src = [p for p in src if int(p.stem[2:]) in wanted]
    out = []
    for f in src:
        path = f if lang == "ur" else folder / lang / f.name
        if not path.exists():
            raise SystemExit(f"missing {path.relative_to(ROOT)}")
        out.append((int(f.stem[2:]), parse_page(path.read_text(encoding="utf-8"))))
    return out


def book_title(slug: str, lang: str) -> str:
    base = ROOT / "books" / slug
    f = base / "translation" / f"title-{lang}.txt"
    if f.exists():
        return f.read_text(encoding="utf-8").strip()
    if lang == "ur" and (base / "book.md").exists():
        first = (base / "book.md").read_text(encoding="utf-8").splitlines()[0]
        return first.lstrip("# ").strip()
    return ""


def build(slug: str, lang: str, pages: list[tuple[int, Page]], fits: dict, out: Path,
          protect: bool) -> None:
    cfg = LANGS[lang]
    doc = Document()
    prepare_styles(doc, cfg)
    prepare_settings(doc, protect)
    body = doc.element.body
    for child in list(body):
        body.remove(child)
    title = book_title(slug, lang)
    last = len(pages) - 1
    for i, (no, page) in enumerate(pages):
        fit = fits[no]
        els: list[OxmlElement] = []
        for b in page.blocks:
            els += block_els(b, cfg, fit, front=not page.printed)
        if not els or els[-1].tag != qn("w:p"):
            els.append(para_el(cfg, line_pt=fit["size"] * fit["line"]))
        for e in els:
            body.append(e)
        sp = sect_pr(cfg)
        if i == last:
            body.append(sp)
        else:
            els[-1].find(qn("w:pPr")).append(sp)
    for (no, page), section in zip(pages, doc.sections):
        set_header_footer(section, no, page.printed, title, cfg)
    out.parent.mkdir(parents=True, exist_ok=True)
    doc.save(out)


# ── fitting loop (Urdu) ────────────────────────────────────────────────

def shrink(fit: dict, cfg: LangCfg) -> bool:
    """One step smaller; False when already at the minimum."""
    if fit["size"] - STEP >= MIN_SIZE - 1e-6:
        fit["size"] = round(fit["size"] - STEP, 2)
        return True
    if fit["line"] - 0.05 >= MIN_LINE - 1e-6:
        fit["line"] = round(fit["line"] - 0.05, 2)
        return True
    if fit["space"] > 0:
        fit["space"] = 0
        return True
    return False


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--lang", choices=list(LANGS), default="ur")
    ap.add_argument("--pages", help="PDF pages, e.g. 1-20 or 7-8,14-15,85 (for trials)")
    ap.add_argument("--protect", action="store_true", help="restrict editing to comments only")
    ap.add_argument("--no-word", action="store_true", help="build the raw .docx only")
    ap.add_argument("--rounds", type=int, default=12, help="max fitting rounds")
    args = ap.parse_args()
    cfg = LANGS[args.lang]

    deliver = ROOT / "books" / args.slug / "deliver"
    deliver.mkdir(parents=True, exist_ok=True)
    suffix = "-p" + args.pages.replace(",", "_") if args.pages else ""
    name = f"{args.slug}-{args.lang}{suffix}"
    raw = deliver / "work" / f"{name}.raw.docx"
    raw.parent.mkdir(exist_ok=True)
    fit_file = deliver / f"docx-fit-{args.lang}.json"

    pages = load_pages(args.slug, args.lang, args.pages)
    saved = json.loads(fit_file.read_text()) if fit_file.exists() else {}
    base = {"size": cfg.size, "line": cfg.line, "space": cfg.space}
    fits = {no: dict(saved.get(str(no), base)) for no, _ in pages}
    print(f"{len(pages)} pages, {args.lang}")

    build(args.slug, args.lang, pages, fits, raw, args.protect)
    if args.no_word:
        print(f"raw: {raw.relative_to(ROOT)}")
        return 0

    from verify_docx import Word, fill_ratio
    with Word() as word:
        for rnd in range(args.rounds + 1):
            m = word.measure(raw)
            if len(m) != len(pages):
                print(f"ERROR: Word sees {len(m)} sections, expected {len(pages)}")
                return 1
            bad = []
            for (no, _), sec in zip(pages, m):
                over = sec["sheets"] > 1
                full = cfg.fit and fill_ratio(sec) > cfg.headroom
                if cfg.fit and (over or full):
                    bad.append((no, sec))
            if not bad:
                break
            if rnd == args.rounds:
                break
            stuck = 0
            for no, sec in bad:
                steps = 3 if sec["sheets"] > 1 else 1
                for _ in range(steps):
                    if not shrink(fits[no], cfg):
                        stuck += 1
                        break
            print(f"round {rnd + 1}: {len(bad)} page(s) too full → shrinking"
                  f" ({', '.join(str(n) for n, _ in bad[:12])}{'…' if len(bad) > 12 else ''})")
            if stuck == len(bad):
                break
            build(args.slug, args.lang, pages, fits, raw, args.protect)

        if not args.pages:
            fit_file.write_text(json.dumps({str(k): v for k, v in fits.items() if v != base},
                                           indent=1, sort_keys=True))
        final = deliver / f"{name}.docx"
        pdf = deliver / f"{name}.pdf"
        word.finalize(raw, final, pdf)
        m = word.measure(final)

    page_map = []
    for (no, page), sec in zip(pages, m):
        page_map.append({"pdf_page": no, "printed": page.printed, "sheets": sec["sheets"],
                         "fill": round(fill_ratio(sec), 3), "fit": fits[no]})
    (deliver / f"page-map-{name.removeprefix(args.slug + '-')}.json").write_text(
        json.dumps(page_map, ensure_ascii=False, indent=1), encoding="utf-8")

    over = [p for p in page_map if p["sheets"] > 1]
    shrunk = [p for p in page_map if p["fit"] != base]
    print(f"sections {len(m)} / source pages {len(pages)}; sheets {sum(p['sheets'] for p in page_map)}")
    print(f"pages on more than one sheet: {len(over)}"
          + (f" → {[p['pdf_page'] for p in over]}" if over else ""))
    print(f"pages shrunk: {len(shrunk)}"
          + (" → " + ", ".join(f"{p['pdf_page']}:{p['fit']['size']}pt/{p['fit']['line']}"
                               for p in shrunk[:40]) if shrunk else ""))
    print(f"docx: {final.relative_to(ROOT)}\npdf:  {pdf.relative_to(ROOT)}")
    return 1 if (cfg.fit and over) else 0


if __name__ == "__main__":
    sys.exit(main())
