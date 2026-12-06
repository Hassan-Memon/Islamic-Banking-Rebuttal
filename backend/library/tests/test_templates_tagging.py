from library.templates_tagging import madhab_of, template_for


def test_headings_from_the_books():
    assert template_for("﴿اصطلاحاتِ فقہیہ﴾") == "glossary"
    assert template_for("بیع مرابحہ", "glossary") == "term"
    assert template_for("وجہ نمبر ۱: کل سرمایہ کا معلوم نہ ہونا") == "reason"
    assert template_for("وجه نمبر ۳ : كل سرمائے كا حاضر و موجود نه هونا") == "reason"
    assert template_for("وجہ نمبر ۱ میں حرمت کا عنصر") == "hurmat"
    assert template_for("وجه نمبر ٦ ميں حرمت كا عنصر") == "hurmat"
    assert template_for("فقہِ مالکی کی عبارات") == "evidence"
    assert template_for("﴿خلافِ شرع امر نمبر ۱: سیکورٹی ڈپازٹ کے نام سے ایڈوانس رقم لینا﴾") == "violation"
    assert template_for("قانونِ اجارہ و بیع") == "law"
    assert template_for("اجارہ بنوکیہ کا حکم") == "ruling"
    assert template_for("کتاب ''غیر سودی بینکاری'' کی عبارت پر تبصرہ") == "comment"
    assert template_for("پہلا اشکال") == "objection"
    assert template_for("جواب ۱") == "answer"
    assert template_for("تقریظ و تصویب") == "endorsement"
    assert template_for("مرابحہ بنوکیہ اور خلاف شرع امور") == "contract"
    assert template_for("اجارہ بنوکیہ کی صورت") == "scenario"
    assert template_for("اجارہ بنوکیہ اور خلافِ شرع امور") == "contract"
    assert template_for("تمہید") == ""


def test_madhab():
    assert madhab_of("فقہِ شافعی کی عبارات") == "shafii"
    assert madhab_of("تمہید") == ""
