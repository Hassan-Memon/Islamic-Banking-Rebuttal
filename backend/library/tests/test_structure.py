from library.structure import build_outline
from library.text import normalize_for_search


def test_headings_make_chapter_and_issue_sections():
    pages = [(9, "<!-- printed page: ۶ -->\n\n## ﴿خلافِ شرع امر نمبر ۱﴾\n\n### رہن کی تفصیل:\n\nرہن دو وجہوں سے ناجائز ہے۔")]
    out = build_outline(pages)
    assert [(s.title, s.kind, s.level) for s in out] == [
        ("خلافِ شرع امر نمبر ۱", "chapter", 1),
        ("رہن کی تفصیل", "issue", 2),
    ]
    assert out[1].blocks[0].role == "review"


def test_roles_and_reference_attachment():
    text = (
        "### مسئلہ\n\n"
        "> میں نے اپنے مقالے میں عرض کیا ہے۔\n\n"
        "<ar>قال الکاسانی: لا یجوز الرهن بالعین.</ar>\n\n"
        "(بدائع الصنائع ۵/۲۰۷، ط: رشیدیہ)\n\n"
        "اقول: یہ درست نہیں۔"
    )
    blocks = build_outline([(10, text)])[0].blocks
    assert [b.role for b in blocks] == ["source", "arabic", "review"]
    assert blocks[0].text == "میں نے اپنے مقالے میں عرض کیا ہے۔"
    assert blocks[1].cite_ref == "(بدائع الصنائع ۵/۲۰۷، ط: رشیدیہ)"


def test_numbered_item_is_not_a_reference():
    blocks = build_outline([(1, "### x\n\n<ar>نص</ar>\n\n(۱)")])[0].blocks
    assert blocks[0].cite_ref == ""
    assert blocks[1].text == "(۱)"


def test_paragraph_split_across_pages_is_joined():
    p1 = "### مسئلہ\n\nیہ پیراگراف اگلے صفحے پر"
    p2 = "<!-- printed page: ۸ -->\n\nجاری رہتا ہے۔\n\nنیا پیراگراف۔"
    blocks = build_outline([(10, p1), (11, p2)])[0].blocks
    assert blocks[0].text == "یہ پیراگراف اگلے صفحے پر جاری رہتا ہے۔"
    assert (blocks[0].page_from, blocks[0].page_to) == (10, 11)
    assert blocks[1].text == "نیا پیراگراف۔"


def test_finished_paragraph_is_not_joined():
    blocks = build_outline([(1, "### x\n\nمکمل جملہ۔"), (2, "دوسرا جملہ۔")])[0].blocks
    assert len(blocks) == 2


def test_footnotes_and_front_matter_and_toc():
    out = build_outline([
        (1, "سرورق کا متن"),
        (2, "## فہرست مضامین\n\nتمہید ‥ ۳"),
        (3, "## تمہید\n\nمتن[1]\n\n---\n\n[1] حاشیہ"),
    ])
    assert [s.kind for s in out] == ["front", "toc", "chapter"]
    assert [b.role for b in out[2].blocks] == ["review", "note"]


def test_cover_before_toc_is_front_and_intro_after_toc_is_split_off():
    out = build_outline([
        (1, "## اِجارۂ بنوکیہ\n\nناشر"),
        (2, "## فہرست مضامین\n\nتمہید ‥ ۳\nصورت ‥ ۴"),
        (3, "<ar>بسم اللہ الرحمن الرحیم</ar>\n\nاللہ تعالیٰ نے انسان کو پیدا کیا۔"),
        (4, "## ۞ خلافِ شرع امر نمبر ۳ ۞"),
    ])
    assert [(s.kind, s.title) for s in out] == [
        ("front", "اِجارۂ بنوکیہ"), ("toc", "فہرست مضامین"), ("chapter", "ابتدائیہ"),
        ("chapter", "خلافِ شرع امر نمبر ۳"),
    ]
    assert [b.role for b in out[2].blocks] == ["arabic", "review"]


def test_arabic_quote_split_across_pages_is_one_arabic_block():
    p1 = "### x\n\n<ar>لأن أثر التثنية و كرى الأنهار و</ar>"
    p2 = "<ar>السرقة يبقى بعد انقضاء مدة الاجارة فيكون فيه نفع صاحب الأرض</ar> الخ"
    blocks = build_outline([(5, p1), (6, p2)])[0].blocks
    assert [b.role for b in blocks] == ["arabic"]
    assert (blocks[0].page_from, blocks[0].page_to) == (5, 6)
    assert "</ar> <ar>" not in blocks[0].text and "و السرقة" in blocks[0].text


def test_arabic_span_over_several_paragraphs_is_balanced():
    text = "### x\n\n<ar>الفقرة الأولى\n\nالفقرة الثانية.</ar>\n\nاردو متن۔"
    blocks = build_outline([(1, text)])[0].blocks
    assert [b.role for b in blocks] == ["arabic", "arabic", "review"]
    assert blocks[0].text == "<ar>الفقرة الأولى</ar>"
    assert blocks[1].text == "<ar>الفقرة الثانية.</ar>"


def test_arabic_span_closed_on_next_page_is_balanced():
    blocks = build_outline([(1, "### x\n\n<ar>بداية النص"), (2, "تتمة النص.</ar>\n\nاردو۔")])[0].blocks
    assert [b.role for b in blocks] == ["arabic", "review"]
    assert blocks[0].text == "<ar>بداية النص تتمة النص.</ar>"


def test_overlong_heading_becomes_bold_paragraph():
    long = "ب" * 200
    out = build_outline([(1, f"## باب\n\n### {long}")])
    assert len(out) == 1
    assert out[0].blocks[0].text == f"**{long}**"


def test_normalize_folds_spelling_variants():
    assert normalize_for_search("<ar>قَالَ الكاساني</ar>") == normalize_for_search("قال الکاسانی")
    assert normalize_for_search("مستأجر ۲۰۷") == "مستاجر 207"
