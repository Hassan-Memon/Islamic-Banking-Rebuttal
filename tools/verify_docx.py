"""Measure and lock-test the page-locked Word files with Microsoft Word itself (Windows, COM).

    uv run --no-project --with python-docx --with pymupdf --with pywin32 \
        python tools/verify_docx.py <slug> [--lang ur|ar|en] [--file path.docx]

Tests (docs/TRANSLATION_MASTER_PLAN.md §6.5):
  1. Word section count = number of source pages
  2. sheets per section match page-map-<lang>.json (Urdu: every page exactly one sheet)
  3. footer labels on the rendered PDF are the expected ones, in order
  4. reopen test: open → save → close → open again, page map identical
  5. edit test: on a copy, three lines added to a middle page → only that page grows (N-A/N-B),
     every other page keeps its sheet count; lines removed → map back to the original
  6. fonts are embedded in the saved file
Exit code 1 when a test fails. Never prints book text.
"""

import argparse
import json
import re
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WD_PAGE = 3              # wdActiveEndPageNumber (physical page, ignores restarts)
WD_VPOS = 6              # wdVerticalPositionRelativeToPage, points
WD_EXPORT_PDF = 17
WD_FORMAT_DOCX = 16


def fill_ratio(sec: dict) -> float:
    """How much of the text area the section's last line reaches (0–1+, by its bottom)."""
    area = sec["page_h"] - sec["top"] - sec["bottom"]
    return (sec["last_y"] + sec["last_h"] - sec["top"]) / area if area else 0.0


class Word:
    def __enter__(self):
        import pythoncom
        import win32com.client
        pythoncom.CoInitialize()
        self.app = win32com.client.DispatchEx("Word.Application")
        self.app.Visible = False
        self.app.DisplayAlerts = 0
        self.app.Options.CheckGrammarAsYouType = False
        self.app.Options.CheckSpellingAsYouType = False
        return self

    def __exit__(self, *exc):
        try:
            self.app.Quit(0)
        except Exception:
            pass

    def open(self, path: Path, readonly=True):
        return self.app.Documents.Open(str(path.resolve()), False, readonly, False)

    def measure_doc(self, doc) -> list[dict]:
        doc.Repaginate()
        out = []
        for i in range(1, doc.Sections.Count + 1):
            sec = doc.Sections(i)
            r = sec.Range
            start = doc.Range(r.Start, r.Start).Information(WD_PAGE)
            end_pos = max(r.Start, r.End - 1)
            end_r = doc.Range(end_pos, end_pos)
            end = end_r.Information(WD_PAGE)
            ps = sec.PageSetup
            para = end_r.Paragraphs(1)
            last_h = para.LineSpacing if para.LineSpacingRule == 4 else para.Range.Font.SizeBi * 1.7
            out.append({"sheets": end - start + 1, "last_y": end_r.Information(WD_VPOS),
                        "last_h": last_h, "top": ps.TopMargin, "bottom": ps.BottomMargin,
                        "page_h": ps.PageHeight})
        return out

    def measure(self, path: Path) -> list[dict]:
        doc = self.open(path)
        try:
            return self.measure_doc(doc)
        finally:
            doc.Close(0)

    def finalize(self, raw: Path, final: Path, pdf: Path):
        """Open the script's file in Word, save it with fonts embedded, export the PDF."""
        doc = self.open(raw, readonly=False)
        try:
            doc.EmbedTrueTypeFonts = True
            doc.SaveSubsetFonts = False
            doc.Fields.Update()
            for s in range(1, doc.Sections.Count + 1):
                doc.Sections(s).Footers(1).Range.Fields.Update()
            doc.SaveAs2(str(final.resolve()), WD_FORMAT_DOCX)
            doc.ExportAsFixedFormat(str(pdf.resolve()), WD_EXPORT_PDF)
        finally:
            doc.Close(0)


# ── checks ─────────────────────────────────────────────────────────────

def sheets(m: list[dict]) -> list[int]:
    return [s["sheets"] for s in m]


def pdf_footer_labels(pdf: Path) -> list[str]:
    import pymupdf
    labels = []
    with pymupdf.open(pdf) as d:
        for page in d:
            r = page.rect
            clip = pymupdf.Rect(0, r.height - 50, r.width, r.height)
            txt = page.get_text("text", clip=clip)
            txt = re.sub(r"p-\d{3}", "", txt)
            labels.append(re.sub(r"\s+", "", txt))
    return labels


def expected_labels(page_map: list[dict], lang: str) -> list[str]:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from build_docx import LANGS, to_digits
    cfg = LANGS[lang]
    out = []
    for p in page_map:
        lab = to_digits(p["printed"], cfg.digits) if p["printed"] else \
            "[" + to_digits(str(p["pdf_page"]), cfg.digits) + "]"
        if p["sheets"] == 1:
            out.append(lab)
        else:
            out += [f"{lab}-{chr(65 + i)}" for i in range(p["sheets"])]
    return out


def norm_label(s: str) -> str:
    # extraction order of mixed RTL digits and letters varies, so compare order-free
    return "".join(sorted(re.sub(r"[\s‎‏]", "", s)))


def fonts_embedded(docx: Path) -> list[str]:
    with zipfile.ZipFile(docx) as z:
        return [n for n in z.namelist() if n.startswith("word/fonts/")]


def edit_test(word: Word, docx: Path, base: list[int], lines: int) -> tuple[bool, str, list[str]]:
    """Add `lines` lines at the top of a middle page of a copy; only that page may grow, and its
    footer must then read N-A, N-B …; after undo the map must be the original again."""
    tmp_dir = Path(tempfile.mkdtemp())
    tmp = tmp_dir / "edit-test.docx"
    shutil.copy(docx, tmp)
    doc = word.open(tmp, readonly=False)
    labels: list[str] = []
    try:
        mid = max(1, doc.Sections.Count // 2)
        r = doc.Sections(mid).Range
        para = doc.Range(r.Start, r.Start).Paragraphs(1).Range
        para.InsertBefore(("ـ " * 40 + "\r") * lines)
        grown = sheets(word.measure_doc(doc))
        if grown[mid - 1] > 1:
            pdf = tmp_dir / "edit-test.pdf"
            doc.ExportAsFixedFormat(str(pdf), WD_EXPORT_PDF)
            first = sum(grown[:mid - 1])
            labels = pdf_footer_labels(pdf)[first:first + grown[mid - 1]]
        doc.Undo(1)
        back = sheets(word.measure_doc(doc))
    finally:
        doc.Close(0)
    others_same = all(g == b for i, (g, b) in enumerate(zip(grown, base)) if i != mid - 1)
    letters_ok = (grown[mid - 1] == 1) or all(
        lab.endswith(chr(65 + i)) or lab.startswith(chr(65 + i)) for i, lab in enumerate(labels))
    ok = others_same and back == base and len(grown) == len(base) and letters_ok
    return ok, (f"section {mid}: {base[mid - 1]} → {grown[mid - 1]} sheet(s) after +{lines} lines; "
                f"other pages unchanged: {others_same}; after undo identical: {back == base}"
                + (f"; labels on the grown page: {labels}" if labels else "")), labels


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--lang", default="ur")
    ap.add_argument("--file", help="docx to test (default: deliver/<slug>-<lang>.docx)")
    args = ap.parse_args()
    deliver = ROOT / "books" / args.slug / "deliver"
    docx = Path(args.file) if args.file else deliver / f"{args.slug}-{args.lang}.docx"
    stem = docx.stem.removeprefix(args.slug + "-")
    page_map = json.loads((deliver / f"page-map-{stem}.json").read_text(encoding="utf-8"))
    pdf = docx.with_suffix(".pdf")
    results = []

    with Word() as word:
        m1 = word.measure(docx)
        results.append(("section count = source pages", len(m1) == len(page_map),
                        f"{len(m1)} sections, {len(page_map)} pages"))
        mapped = [p["sheets"] for p in page_map]
        results.append(("sheets per page match page-map", sheets(m1) == mapped,
                        f"{sum(sheets(m1))} sheets"))
        if args.lang == "ur":
            over = [p["pdf_page"] for p, s in zip(page_map, sheets(m1)) if s > 1]
            results.append(("Urdu: every page on exactly one sheet", not over,
                            f"overflowing: {over}" if over else "all single"))

        tmp = Path(tempfile.mkdtemp()) / "reopen.docx"
        shutil.copy(docx, tmp)
        d = word.open(tmp, readonly=False)
        d.Save()
        d.Close(0)
        m2 = word.measure(tmp)
        results.append(("reopen test (open-save-close-open)", sheets(m2) == sheets(m1), ""))

        ok, info, _ = edit_test(word, docx, sheets(m1), 3)
        results.append(("edit test: +3 lines, the page absorbs them", ok, info))
        ok, info, _ = edit_test(word, docx, sheets(m1), 45)
        results.append(("edit test: +45 lines, only that page grows to N-A/N-B", ok, info))

    if pdf.exists():
        got = pdf_footer_labels(pdf)
        exp = expected_labels(page_map, args.lang)
        same = len(got) == len(exp) and all(norm_label(a) == norm_label(b) for a, b in zip(got, exp))
        bad = [i + 1 for i, (a, b) in enumerate(zip(got, exp)) if norm_label(a) != norm_label(b)]
        results.append(("PDF footer labels as expected", same,
                        f"{len(got)} PDF pages, {len(exp)} expected"
                        + (f"; differ at sheets {bad[:10]}" if bad else "")))
    else:
        results.append(("PDF footer labels as expected", False, "no PDF"))

    emb = fonts_embedded(docx)
    results.append(("fonts embedded", bool(emb), f"{len(emb)} font part(s)"))

    failed = 0
    for name, ok, info in results:
        failed += not ok
        print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  — {info}" if info else ""))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
