/**
 * Search normalisation — keep in sync with backend/library/text.py (normalize_for_search).
 * Applied to the Pagefind index text at build time and to the reader's query in the browser,
 * so «الكاساني» finds «الکاسانی» and harakat never block a match.
 */

const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
const LETTERS: Record<string, string> = {
  "ي": "ی", "ى": "ی", "ئ": "ی", "ې": "ی",
  "ك": "ک",
  "ة": "ہ", "ۃ": "ہ", "ه": "ہ", "ھ": "ہ",
  "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا",
  "ؤ": "و",
};
const DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/**
 * Arabic pages: the same folding, written back in Arabic letters, so result snippets read as Arabic.
 * One-to-one on the folded alphabet, so a query matches exactly what the Urdu form would.
 */
const TO_ARABIC: Record<string, string> = { "ی": "ي", "ک": "ك", "ہ": "ه" };

export function normalizeForSearch(text: string, lang: "ur" | "ar" = "ur"): string {
  const folded = fold(text);
  return lang === "ar" ? folded.replace(/[یکہ]/g, (c) => TO_ARABIC[c]) : folded;
}

/**
 * How Arabic quoted in the Urdu books is shown: the transcription keeps Urdu letter forms
 * (ہ ھ ۃ ک) inside Arabic; Arabic readers expect ه ة ك. Same mapping as tools/build_docx.py AR_DISPLAY.
 */
const AR_DISPLAY: Record<string, string> = { "ہ": "ه", "ھ": "ه", "ۃ": "ة", "ک": "ك" };
export const arabicDisplay = (s: string) => s.replace(/[ہھۃک]/g, (c) => AR_DISPLAY[c]);

function fold(text: string): string {
  return text
    .replace(/<\/?ar>|<!--.*?-->|\*\*/g, " ")
    .replace(DIACRITICS, "")
    .replace(/[\s\S]/g, (c) => {
      if (LETTERS[c]) return LETTERS[c];
      const d = DIGITS.indexOf(c);
      if (d >= 0) return String(d);
      const a = ARABIC_DIGITS.indexOf(c);
      return a >= 0 ? String(a) : c;
    })
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Urdu shown in Urdu letter forms. Some transcribed passages were typed with an Arabic keyboard
 * (نه، هونا، كا، ميں), which Nastaliq draws in Arabic shapes. For display only, outside <ar> spans:
 * ي ى → ی · ك → ک · ة → ۃ · tatweel dropped · Arabic-Indic ٤٥٦ → Urdu ۴۵۶ ·
 * ه → ہ, except known aspirated (دو چشمی) words (بهی، تها، کچه، سمجه…), where it stands for ھ.
 * A general rule cannot tell کہا from کھا, so the aspirated words are listed.
 * The stored transcription is not changed (the Word files and the admin keep it as typed).
 */
const ASPIRATED_WORDS = /(?<![\u0600-\u06FF])(بهی|بهي|تها|تهی|تهي|تهے|کچه|كچه|سمجه|پهر|رکه|ركه|دیکه|ديكه|لکه|لكه|کهڑ|كهڑ)/g;
const UR_FORMS: Record<string, string> = { "ي": "ی", "ى": "ی", "ك": "ک", "ة": "ۃ", "٤": "۴", "٥": "۵", "٦": "۶", "ـ": "" };

function urduSegment(s: string): string {
  return s
    .replace(ASPIRATED_WORDS, (w) => w.replace("ه", "ھ"))
    .replace(/[يىكة٤٥٦ـ]/g, (c) => UR_FORMS[c])
    .replace(/ه/g, "ہ");
}

/** Text in Urdu letter forms, leaving <ar>…</ar> spans as they are. */
export function urduForms(text: string): string {
  return text.split(/(<ar>[\s\S]*?<\/ar>)/).map((part) => (part.startsWith("<ar>") ? part : urduSegment(part))).join("");
}
