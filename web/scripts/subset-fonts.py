"""Build the site's Urdu web fonts: Jameel Noori Nastaleeq (text) and its Kasheeda cut (headings).

    uv run --no-project --with fonttools --with brotli --with uharfbuzz python web/scripts/subset-fonts.py

Run it again whenever a book is added, the UI text changes, or a new font file is dropped in.

Why: the source fonts are ~10 MB each (≈20,000 ligature glyphs). A page only ever uses the ligatures
that occur in our own text, so every Urdu word in books/*/pages and in the interface is shaped with
HarfBuzz and only the glyphs that shaping actually produced are kept (plus every letter-pair, so text
typed later, e.g. in search, still joins correctly). Result: ≈1 MB woff2 for the text font.

Input   web/fonts-src/*.ttf    — the regular font; any file with "kasheeda" in its name is the heading font.
Output  web/public/fonts/<name>.<hash>.woff2   (hashed name → cached forever, a new build gets a new URL)
        web/app/fonts.generated.css            (@font-face rules, imported by globals.css)
        web/lib/fonts.generated.ts             (the URL to preload on Urdu pages)
"""

import hashlib
import html
import io
import re
from pathlib import Path

import uharfbuzz as hb
from fontTools import subset
from fontTools.ttLib import TTFont

WEB = Path(__file__).resolve().parent.parent
ROOT = WEB.parent
SRC = WEB / "fonts-src"
OUT = WEB / "public" / "fonts"

WORD = re.compile(r"[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿‌‍]+")
AR_SPAN = re.compile(r"<ar>.*?</ar>", re.S)  # Arabic quotations are set in Amiri, not Nastaliq
LETTERS = "ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيٹپچڈڑژکگںھہۂۃیےۓ"
MARKS = "ًٌٍَُِّْٰٖٔٗ"
SIZE_ADJUST = "125%"
UNICODES = "U+0020-007E,U+00A0,U+0600-06FF,U+0750-077F,U+200C-200F,U+2018-201D,U+2026,U+FD3E-FD3F,U+FDF2,U+FDFA,U+FDFD"


def words_from(paths, only_headings=False):
    words = set()
    for p in paths:
        text = p.read_text("utf-8", errors="ignore")
        text = AR_SPAN.sub(" ", text)
        if only_headings:
            text = "\n".join(l for l in text.splitlines() if l.lstrip().startswith("#"))
        words.update(WORD.findall(text))
    return words


def coverage_words():
    """Every letter alone and in every two-letter join, with and without the common marks."""
    out = set(LETTERS)
    for a in LETTERS:
        for b in LETTERS:
            out.add(a + b)
            out.add("ب" + a + b + "ب")
        for m in MARKS:
            out.add("ب" + a + m + "ب")
    out.update(c for c in "۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩،؛؟۔")
    return out


def used_glyphs(font_path, words):
    face = hb.Face(hb.Blob.from_file_path(str(font_path)))
    font = hb.Font(face)
    order = TTFont(font_path, lazy=True).getGlyphOrder()
    used = {".notdef", "space"}
    ids = set()

    def trace(msg):
        # Every intermediate glyph counts, not only the final ones: init/medi/fina produce forms that later
        # lookups (calt/rlig) consume — drop those and the subsetter prunes the earlier lookups as empty.
        # (Before the first lookup the buffer still holds Unicode codepoints, hence "end lookup" only.)
        if msg.startswith("end lookup"):
            ids.update(g.codepoint for g in buf.glyph_infos)
        return True

    for w in words:
        buf = hb.Buffer()
        buf.add_str(w)
        buf.guess_segment_properties()
        buf.set_message_func(trace)
        hb.shape(font, buf, {})
        ids.update(g.codepoint for g in buf.glyph_infos)
    used.update(order[i] for i in ids)
    return used


def build(font_path, words, name):
    glyphs = used_glyphs(font_path, words)
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.layout_closure = False  # keep only ligatures our text produces; the rest fall back to letter joins
    opts.hinting = False
    opts.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13]  # keep the copyright/licence records
    opts.notdef_outline = True
    font = subset.load_font(str(font_path), opts)
    sub = subset.Subsetter(opts)
    sub.populate(glyphs=sorted(glyphs), unicodes=subset.parse_unicodes(UNICODES))
    sub.subset(font)
    buf = io.BytesIO()
    subset.save_font(font, buf, opts)
    data = buf.getvalue()
    file = f"{name}.{hashlib.sha256(data).hexdigest()[:10]}.woff2"
    for old in OUT.glob(f"{name}.*.woff2"):
        old.unlink()
    (OUT / file).write_bytes(data)
    total = len(TTFont(font_path, lazy=True).getGlyphOrder())
    print(f"{font_path.name}: {len(glyphs)}/{total} glyphs → {file} ({len(data) / 1024:.0f} KiB)")
    return f"/fonts/{file}"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    fonts = sorted(SRC.glob("*.tt[fc]")) + sorted(SRC.glob("*.otf"))
    heading_src = next((f for f in fonts if "kasheeda" in f.name.lower()), None)
    text_src = next((f for f in fonts if f is not heading_src), None)
    if not text_src:
        raise SystemExit(f"no font in {SRC} — put 'Jameel Noori Nastaleeq.ttf' there")

    pages = sorted(ROOT.glob("books/*/pages/p-*.md")) + sorted(ROOT.glob("books/*/book.md"))
    ui = [p for p in [*WEB.glob("lib/*.ts"), *WEB.glob("app/**/*.tsx"), *WEB.glob("components/*.tsx")]
          if ".generated." not in p.name]
    cover = coverage_words()

    text_url = build(text_src, words_from(pages) | words_from(ui) | cover, "jameel-noori")
    heading_url = None
    if heading_src:
        books = sorted(ROOT.glob("books/*/book.md"))
        heading_words = words_from(pages, only_headings=True) | words_from(books, only_headings=True) | words_from(ui) | cover
        # Titles the site builds from the database can differ slightly from the Markdown headings, so the last
        # build's <h1>–<h4> text is included too (absent on a first run; run again after building).
        for p in (WEB / "out").glob("ur/**/*.html"):
            for h in re.findall(r"<h[1-4][^>]*>(.*?)</h[1-4]>", p.read_text("utf-8", errors="ignore"), re.S):
                heading_words.update(WORD.findall(html.unescape(re.sub(r"<[^>]+>", " ", h))))
        heading_url = build(heading_src, heading_words, "jameel-noori-kasheeda")
    else:
        for old in OUT.glob("jameel-noori-kasheeda.*.woff2"):
            old.unlink()
        print("no Kasheeda font in web/fonts-src — headings use the regular cut")

    css = [
        "/* Generated by web/scripts/subset-fonts.py — do not edit. */",
        # local() first: readers who have the font installed download nothing. Jameel draws small for its
        # em size (the site's sizes were set for Noto Nastaliq), hence size-adjust rather than every font-size.
        f'@font-face {{ font-family: "JNN Text"; src: local("Jameel Noori Nastaleeq"), '
        f'url("{text_url}") format("woff2"); font-display: swap; size-adjust: {SIZE_ADJUST}; }}',
    ]
    if heading_url:
        css += [
            f'@font-face {{ font-family: "JNN Heading"; src: local("Jameel Noori Kasheeda"), '
            f'url("{heading_url}") format("woff2"); font-display: swap; size-adjust: {SIZE_ADJUST}; }}',
            # Urdu headings (Urdu pages, and the Urdu original shown on English/Arabic pages). The Kasheeda cut
            # has no bold, and a faked bold smears its stretched strokes, so the weight is normal.
            'html[lang="ur"] :is(h1, h2, h3, h4), html:not([lang="ur"]) [lang="ur"] :is(h1, h2, h3, h4) '
            '{ font-family: "JNN Heading", "Jameel Noori Kasheeda", var(--font-urdu); font-weight: 400; }',
        ]
    (WEB / "app" / "fonts.generated.css").write_text("\n".join(css) + "\n", "utf-8")
    (WEB / "lib" / "fonts.generated.ts").write_text(
        "// Generated by web/scripts/subset-fonts.py — do not edit.\n"
        f'export const URDU_TEXT_FONT = "{text_url}";\n'
        f"export const URDU_HEADING_FONT: string | null = {repr(heading_url).replace(chr(39), chr(34)) if heading_url else 'null'};\n",
        "utf-8",
    )


if __name__ == "__main__":
    main()
