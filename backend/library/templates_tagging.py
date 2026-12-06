"""Layout hints for sections, read from the book's own headings.

The books are regular: چار مسائل proves each وجہ from the four madhabs and closes with
"حرمت کا عنصر"; اجارہ بنوکیہ walks through numbered خلافِ شرع امور, each with قانون / حکم / تبصرہ.
A template only tells the site how to lay a section out. It never adds words to the book.
"""

import re

# Arabic/Persian letter variants the transcriptions mix (ه/ہ/ھ, ي/ى/ی, ك/ک, digits).
_FOLD = str.maketrans({"ه": "ہ", "ھ": "ہ", "ة": "ہ", "ي": "ی", "ى": "ی", "ك": "ک", "ـ": None, "ِ": None, "َ": None, "ُ": None, "ٔ": None})

MADHABS = {"حنفی": "hanafi", "مالکی": "maliki", "شافعی": "shafii", "حنبلی": "hanbali"}

# Order matters: first match wins.
RULES: list[tuple[str, re.Pattern]] = [
    ("glossary", re.compile(r"اصطلاحات")),
    ("hurmat", re.compile(r"حرمت\s*کا\s*عنصر")),
    ("evidence", re.compile(r"فقہ\s*(حنفی|مالکی|شافعی|حنبلی)\s*کی\s*عبارات")),
    ("reason", re.compile(r"وجہ\s*نمبر")),
    ("contract", re.compile(r"خلاف\s*شرع\s*امور$")),
    ("scenario", re.compile(r"بنوکیہ\s*کی\s*صورت$")),
    ("violation", re.compile(r"خلاف\s*شرع\s*امر\s*نمبر")),
    ("objection", re.compile(r"(اشکال|شبہ)")),
    ("answer", re.compile(r"^جواب")),
    ("law", re.compile(r"^قانون|قانون\s*کا\s*حاصل")),
    ("ruling", re.compile(r"کا\s*حکم\s*$")),
    ("comment", re.compile(r"تبصرہ")),
    ("endorsement", re.compile(r"^تقریظ")),
]


def fold(title: str) -> str:
    return re.sub(r"\s+", " ", title.translate(_FOLD)).strip()


def template_for(title: str, parent_template: str = "") -> str:
    """The template for a heading; children of the glossary chapter are term cards."""
    t = fold(title)
    for name, pattern in RULES:
        if pattern.search(t):
            return name
    if parent_template == "glossary":
        return "term"
    return ""


def madhab_of(title: str) -> str:
    t = fold(title)
    return next((v for k, v in MADHABS.items() if k in t), "")
