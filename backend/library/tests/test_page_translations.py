from library.page_translations import assemble, file_paragraphs
from library.structure import build_outline

P1 = """<!-- printed page: ۱ -->

## پہلا باب

> مصنف کا اقتباس

<ar>قال العلامة: يجوز</ar>

(الهداية ۳/۲)

یہ جائزہ ہے اور جملہ جاری"""

P2 = """<!-- printed page: ۲ -->

رہتا ہے۔

### دوسرا مسئلہ
اسی سطر میں متن"""

EN1 = """<!-- printed page: ۱ -->
<!-- lang: en; source: p-001.md -->

## Chapter One

> The author's quote

<ar>قال العلامة: يجوز</ar>
<gloss>The scholar said: it is permitted.</gloss>

(al-Hidayah 3/2)

This is the review and the sentence"""

EN2 = """<!-- printed page: ۲ -->
<!-- lang: en; source: p-002.md -->

continues.

### Second issue
Text on the same line"""


def _counts(pages):
    return {n: len(file_paragraphs(t)) for n, t in pages}


def test_sources_traced_and_assembled():
    pages = [(1, P1), (2, P2)]
    outline = build_outline(pages)
    chapter, issue = outline
    assert chapter.title_source == (1, 1, "title")
    assert [b.role for b in chapter.blocks] == ["source", "arabic", "review"]
    assert chapter.blocks[1].cite_source == (1, 4, "full")
    assert chapter.blocks[2].sources == [(1, 5, "full"), (2, 1, "full")]  # joined across the page break
    assert issue.blocks[0].sources == [(2, 2, "rest")]

    res = assemble(outline, _counts(pages), {1: EN1, 2: EN2}, "en")
    assert res.titles == {0: "Chapter One", 1: "Second issue"}
    assert res.blocks[(0, 0)] == "The author's quote"  # quote marker removed like the Urdu
    assert res.blocks[(0, 1)] == "The scholar said: it is permitted."  # Arabic block → gloss only
    assert res.blocks[(0, 2)] == "This is the review and the sentence continues."
    assert res.blocks[(1, 0)] == "Text on the same line"
    assert res.cites == {(0, 1): "(al-Hidayah 3/2)"}  # the reference line travels with its block


def test_mismatched_and_missing_pages_are_skipped():
    pages = [(1, P1), (2, P2)]
    outline = build_outline(pages)
    broken = EN1.replace("\n\n(al-Hidayah 3/2)", "")
    res = assemble(outline, _counts(pages), {1: broken}, "ar")
    assert res.mismatched_pages == {1} and res.missing_pages == {2}
    assert res.blocks == {} and res.titles == {}
