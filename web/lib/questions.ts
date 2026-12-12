/**
 * Questions a reader arrives with («کیا یہ جائز ہے؟»), each pointing to where the author answers it.
 *
 * Editorial rule (docs/PLAN.md §1): the question is the site's wording; the answer is never ours.
 * A card shows the author's own heading and, when given, the author's own paragraphs, quoted whole.
 * `from` pins the first quoted paragraph by its opening words, and the build fails if it is missing
 * or is not the author's text (role "review"): many sections open with the other book's words
 * («اس عنوان کے تحت فرماتے ہیں:» …), and those must never be shown as the answer.
 * A slug that no longer exists also fails the build, so a rebuilt outline cannot leave a card wrong.
 */
import { type Block, type BookExport, getBook, type Section, sectionHasLang, translationOf } from "@/lib/api";
import type { Lang } from "@/lib/i18n";
import { strip } from "@/lib/text";

type Ref = { book: string; slug: string };
type Answer = Ref & { from?: string; count?: number };
export type Question = { key: string; q: Record<Lang, string>; answer: Answer; more?: Ref[] };

const MAIN = "ghair-soodi-bankari-munsifana-jaiza-2";
const CHAAR = "chaar-masail";
const IJARA = "ijara-bunukiya";

export const QUESTIONS: Question[] = [
  {
    key: "deposit",
    q: {
      ur: "اسلامی بینک میں سیونگ یا ڈپازٹ اکاؤنٹ کھولنا اور اس کا نفع لینا کیسا ہے؟",
      en: "May I keep a savings or deposit account in an Islamic bank and take its profit?",
      ar: "ما حكم فتح حساب توفير أو وديعة في بنك إسلامي وأخذ ربحه؟",
    },
    answer: { book: CHAAR, slug: "s064", from: "نیز اس شرکت کو" },
    more: [{ book: MAIN, slug: "s157" }, { book: CHAAR, slug: "s065" }],
  },
  {
    key: "car-ijarah",
    q: {
      ur: "بینک سے گاڑی اجارہ (لیزنگ) پر لینا کیسا ہے؟",
      en: "May I lease a car from a bank (bank ijarah)?",
      ar: "ما حكم استئجار سيارة من البنك (الإجارة المصرفية)؟",
    },
    answer: { book: IJARA, slug: "s008", from: "اس میں پانچ خلافِ شرع امور ہیں", count: 6 },
    more: [{ book: IJARA, slug: "s023" }, { book: MAIN, slug: "s100" }],
  },
  {
    key: "murabaha",
    q: {
      ur: "بینک کے مرابحہ سے گھر، گاڑی یا سامان خریدنا کیسا ہے؟",
      en: "May I buy a house, a car or goods through a bank's murabahah?",
      ar: "ما حكم شراء بيت أو سيارة أو بضاعة عن طريق مرابحة البنك؟",
    },
    answer: { book: IJARA, slug: "s077", from: "مرابحہ شرعیہ شروط فاسدہ سے پاک" },
    more: [{ book: IJARA, slug: "s069" }, { book: MAIN, slug: "s123" }],
  },
  {
    key: "current-account",
    q: {
      ur: "اسلامی بینک کے کرنٹ اکاؤنٹ پر سہولیات لینا کیسا ہے؟",
      en: "May I take the facilities an Islamic bank offers on a current account?",
      ar: "ما حكم الانتفاع بتسهيلات الحساب الجاري في البنك الإسلامي؟",
    },
    answer: { book: MAIN, slug: "s197", from: "اسلامی نامی بینکوں نے کرنٹ اکاؤنٹ پر" },
  },
  {
    key: "job",
    q: {
      ur: "اسلامی بینک میں ملازمت کرنا کیسا ہے؟",
      en: "May I work for an Islamic bank?",
      ar: "ما حكم العمل في بنك إسلامي؟",
    },
    answer: { book: MAIN, slug: "s157" },
    more: [{ book: MAIN, slug: "s052" }],
  },
  {
    key: "alternative",
    q: {
      ur: "تو پھر شرعی متبادل کیا ہے؟",
      en: "Then what is the alternative within the Shariah?",
      ar: "فما البديل الشرعي إذن؟",
    },
    answer: { book: CHAAR, slug: "s126" },
    more: [{ book: CHAAR, slug: "s127" }, { book: CHAAR, slug: "s128" }, { book: MAIN, slug: "s132" }],
  },
  {
    key: "security-deposit",
    q: {
      ur: "اجارے میں بینک کا سیکورٹی ڈپازٹ لینا کیسا ہے؟",
      en: "What about the security deposit a bank takes in ijarah?",
      ar: "ما حكم التأمين النقدي الذي يأخذه البنك في الإجارة؟",
    },
    answer: { book: IJARA, slug: "s010", from: "اس میں تین احتمال ہیں", count: 3 },
    more: [{ book: MAIN, slug: "s061" }, { book: CHAAR, slug: "s129" }],
  },
  {
    key: "late-fee",
    q: {
      ur: "قسط میں تاخیر پر «صدقہ» کے نام سے جرمانہ دینا کیسا ہے؟",
      en: "What about the late-payment penalty paid as “charity”?",
      ar: "ما حكم غرامة التأخير باسم «الالتزام بالتصدق»؟",
    },
    answer: { book: IJARA, slug: "s037" },
    more: [{ book: MAIN, slug: "s110" }, { book: IJARA, slug: "s074" }],
  },
  {
    key: "musharakah",
    q: {
      ur: "شرکتِ متناقصہ (ہوم فنانس) کی کیا حیثیت ہے؟",
      en: "What about diminishing musharakah (home finance)?",
      ar: "ما حكم المشاركة المتناقصة (تمويل المنازل)؟",
    },
    answer: { book: MAIN, slug: "s095" },
    more: [{ book: MAIN, slug: "s063" }],
  },
];

/** The questions on the home page, in this order. */
export const HOME_QUESTIONS = ["deposit", "car-ijarah", "murabaha", "current-account", "job", "alternative"];

export type Linked = { book: BookExport; section: Section };
export type ResolvedQuestion = { key: string; q: string; answer: Linked; quote: string[]; machine: boolean; more: Linked[] };

const norm = (s: string) => strip(s).replace(/\s+/g, " ").trim();

function find(book: BookExport, slug: string): Section {
  const s = book.sections.find((x) => x.slug === slug);
  if (!s) throw new Error(`lib/questions.ts: ${book.slug}/${slug} does not exist (outline rebuilt?)`);
  return s;
}

/** The author's paragraphs a card quotes; throws if they are not the author's own text. */
function quoted(book: BookExport, section: Section, a: Answer): Block[] {
  if (!a.from) return [];
  const i = section.blocks.findIndex((b) => norm(b.text_ur).startsWith(norm(a.from!)));
  if (i < 0) throw new Error(`lib/questions.ts: no paragraph in ${book.slug}/${section.slug} starts «${a.from}»`);
  const blocks = section.blocks.slice(i, i + (a.count ?? 1));
  const notOwn = blocks.find((b) => b.role !== "review");
  if (notOwn) throw new Error(`lib/questions.ts: ${book.slug}/${section.slug} «${a.from}»: a quoted paragraph is "${notOwn.role}", not the author's text`);
  return blocks;
}

/** The questions answerable in `lang`: a question whose answer is not in that language is left out. */
export async function resolveQuestions(lang: Lang, keys?: string[]): Promise<ResolvedQuestion[]> {
  const list = keys ? keys.map((k) => QUESTIONS.find((q) => q.key === k)!) : QUESTIONS;
  const out: ResolvedQuestion[] = [];
  for (const q of list) {
    const book = await getBook(q.answer.book);
    const section = find(book, q.answer.slug);
    const blocks = quoted(book, section, q.answer);
    if (!book.languages.includes(lang) || !sectionHasLang(section, lang)) continue;
    const texts = blocks.map((b) => (lang === "ur" ? b.text_ur : translationOf(b, lang)?.text ?? ""));
    const more: Linked[] = [];
    for (const r of q.more ?? []) {
      const b = await getBook(r.book);
      const s = find(b, r.slug);
      if (b.languages.includes(lang) && sectionHasLang(s, lang)) more.push({ book: b, section: s });
    }
    out.push({
      key: q.key,
      q: q.q[lang],
      answer: { book, section },
      // A paragraph missing in this language drops the quote, not the question: the heading still answers.
      quote: texts.every((x) => x.trim()) ? texts.map(norm) : [],
      machine: lang !== "ur" && blocks.some((b) => translationOf(b, lang)?.status === "machine"),
      more,
    });
  }
  return out;
}
