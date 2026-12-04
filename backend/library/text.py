"""Urdu/Arabic text helpers: search normalisation and transcription markup."""

import re

# Harakat and Quranic annotation marks — ignored in search, kept in displayed text.
_DIACRITICS = re.compile("[ؐ-ًؚ-ٰٟۖ-ۭ]")
_TATWEEL = "ـ"
_LETTER_MAP = str.maketrans({
    "ي": "ی", "ى": "ی", "ئ": "ی", "ې": "ی",
    "ك": "ک",
    "ة": "ہ", "ۃ": "ہ", "ه": "ہ", "ھ": "ہ",
    "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا",
    "ؤ": "و",
    "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
    "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
    "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
})
_TAGS = re.compile(r"</?ar>|<!--.*?-->|\*\*|^>\s?|^#{1,6}\s", re.M)
_SPACE = re.compile(r"\s+")


def normalize_for_search(text: str) -> str:
    """Fold Urdu/Arabic spelling variants so a search matches however a word is typed.

    Used only for hidden search columns and queries — never for displayed text.
    Note: ہ/ھ are folded together, which merges do-chashmi forms (e.g. بھی → بہی); this is
    deliberate for search recall.
    """
    text = _TAGS.sub(" ", text)
    text = _DIACRITICS.sub("", text).replace(_TATWEEL, "")
    text = text.translate(_LETTER_MAP)
    return _SPACE.sub(" ", text).strip()


def strip_markup(text: str) -> str:
    """Remove transcription markup (<ar>, comments, bold, quote/heading prefixes)."""
    return _SPACE.sub(" ", _TAGS.sub(" ", text)).strip()
