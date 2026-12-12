from library.outline_fix import Sec, is_toc_text, new_parents, toc_continuations
from library.structure import build_outline


def S(slug, title, kind="chapter", parent=None, texts=("متن۔",)):
    return Sec(slug, title, kind, parent, list(texts))


def test_contents_continued_under_a_heading_is_contents():
    secs = [
        S("s007", "المحتویات", "toc", texts=["تمہیدی باتیں ‥ ۸\nتمہید ‥ ۴۰"]),
        S("s008", "ضمیمہ", "appendix", texts=["متبادل حاضر ہے ‥ ۳۷۲\nبعض ضروری تنبیہات ‥ ۳۸۱"]),
        S("s009", "تمہیدی باتیں"),
        S("s156", "ضمیمہ", "appendix", texts=[]),  # the real appendix: not after the contents
    ]
    assert toc_continuations(secs) == ["s008"]
    assert is_toc_text("کرنٹ اکاؤنٹ پر سہولیات کا حصول سود ہے ‥ ۳۸۶")
    assert not is_toc_text("بینک کے منجمد اثاثے مشترک ہیں؟")


def test_parser_types_a_headed_contents_page_as_contents():
    pages = [
        (7, "## المحتویات\n\nتمہیدی باتیں ‥ ۸\n\nتمہید ‥ ۴۰"),
        (8, "## ضمیمہ\n\nمتبادل حاضر ہے ‥ ۳۷۲\n\nبعض ضروری تنبیہات ‥ ۳۸۱"),
        (9, "## تمہیدی باتیں\n\nپہلی بات۔"),
    ]
    assert [(s.title, s.kind) for s in build_outline(pages)] == [
        ("المحتویات", "toc"), ("ضمیمہ", "toc"), ("تمہیدی باتیں", "chapter")]


def test_points_continuing_a_parents_numbering_join_it():
    secs = [
        S("s009", "تمہیدی باتیں"),
        S("s010", "(۱) کسی نامور شخصیت کی رائے", "issue", parent="s009"),
        S("s011", "۲ کسی شخصیت کے قول کی تضعیف"),
        S("s012", "۳ راجح قول پر عمل کرنا"),
        S("s016", "تقریظ و تائید"),
    ]
    assert new_parents(secs) == {"s011": "s009", "s012": "s009"}


def test_numbered_masail_take_the_headings_up_to_the_next():
    secs = [
        S("s031", "تمہید"),
        S("s033", "(۱) یومیہ پیداوار"),
        S("s041", "اُصولِ مسلَّمہ"),
        S("s044", "أقول"),
        S("s047", "(۲) وزن (Weightage)"),
        S("s110", "(۳) لزومِ التزامِ تصدقِ مال"),
        S("s111", "(۱) اصل مسئلہ"),       # a sub-series restarting inside (۳)
        S("s112", "(۲) بعض مالکیہ کا قول"),
        S("s117", "(۴) قبضِ امانت"),
        S("s119", "خلاصۂ کلام"),
        S("s124", "مفروضۂ شخصِ قانونی"),
        S("s156", "ضمیمہ", "appendix"),
    ]
    moves = new_parents(secs)
    assert moves == {"s041": "s033", "s044": "s033", "s111": "s110", "s112": "s110"}
    # The book does not mark where the last مسئلہ ends: only an editor's `end` extends it.
    assert new_parents(secs, end="s124") == {**moves, "s119": "s117"}


def test_no_numbered_series_no_moves():
    secs = [S("a", "تمہید"), S("b", "(۱) صرف ایک"), S("c", "بعد")]
    assert new_parents(secs) == {}


def test_sections_after_an_appendix_title_page_belong_to_it():
    secs = [
        S("s155", "حقیقت کیا ہے؟"),
        S("s156", "ضمیمہ", "appendix", texts=[]),
        S("s157", "اسلامی نامی بینکوں میں رقم لگانا"),
        S("s158", "پہلی وجہ", "issue", parent="s157"),
        S("s183", "متبادل حاضر ھے"),
    ]
    assert new_parents(secs) == {"s157": "s156", "s183": "s156"}
    # An appendix with its own text is a section, not a title page.
    secs[1].texts = ["ضمیمے کا متن۔"]
    assert new_parents(secs) == {}
