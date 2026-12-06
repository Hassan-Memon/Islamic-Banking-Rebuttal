from library.page_sync import find_paragraph, replace_text, set_quote
from library.quote_check import reasons

PAGE = """<!-- printed page: 152 -->
حضرت فرماتے ہیں:

''مواضعت پیشین غیر معتبر نہیں ہوئی، بلکہ معتبر ہوگی
اور عقد صورۃً مطلق ہوگا۔''

اس پر عرض ہے کہ <ar>الشرط المتقدم</ar> کا حکم یہ ہے۔"""

BLOCK = "''مواضعت پیشین غیر معتبر نہیں ہوئی، بلکہ معتبر ہوگی\nاور عقد صورۃً مطلق ہوگا۔''"


def test_marks_and_unmarks_a_quote():
    marked = set_quote(PAGE, BLOCK, quote=True)
    assert "> ''مواضعت" in marked and "> اور عقد" in marked
    assert "حضرت فرماتے ہیں:" in marked and "> حضرت" not in marked  # neighbours untouched
    assert set_quote(marked, BLOCK, quote=False) == PAGE  # round trip


def test_continuation_page_matches_inside_block():
    page2 = "اور عقد صورۃً مطلق ہوگا۔''\n\nدوسری بات"
    out = set_quote(page2, BLOCK, quote=True, continuation=True)
    assert out.startswith("> اور عقد")
    assert out.endswith("دوسری بات")


def test_ar_tags_do_not_stop_the_match():
    assert find_paragraph(PAGE, "اس پر عرض ہے کہ الشرط المتقدم کا حکم یہ ہے۔") == 4


def test_replace_text_keeps_other_paragraphs():
    out = replace_text(PAGE, "اس پر عرض ہے کہ <ar>الشرط المتقدم</ar> کا حکم یہ ہے۔", "اس پر عرض ہے۔", quote=False)
    assert out.endswith("اس پر عرض ہے۔") and "حضرت فرماتے ہیں:" in out


def test_not_found():
    assert set_quote(PAGE, "یہ عبارت اس صفحے پر نہیں ہے بالکل بھی", quote=True) is None


def test_quote_reasons():
    assert reasons("حضرت مفتی صاحب لکھتے ہیں:", "عظمت کا قائل ہونا", "review") == ["follows «… فرماتے ہیں:»"]
    assert reasons(None, "''وعدہ کا ایفاء''", "review") == ["opens with quote marks"]
    assert reasons("لکھتے ہیں:", "متن", "source") == []
    assert reasons("عام بات ہے۔", "عام جواب", "review") == []
