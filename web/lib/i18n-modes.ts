/**
 * Interface strings for the three reading modes, the indexes and search filters.
 * UI vocabulary only (labels for the book's own headings), never content.
 */

import type { SectionTemplate } from "./api";
import type { Lang } from "./i18n";
import type { Madhab } from "./units";

type ModeDict = {
  tpl: Partial<Record<SectionTemplate, string>>;
  madhab: Record<Madhab, string>;
  // primer
  pathTitle: string;
  pathIntro: string;
  minutes: (n: string) => string;
  stepOf: (i: string, n: string) => string;
  done: string;
  lessons: (n: string) => string;
  glossaryTitle: string;
  glossaryIntro: string;
  allTerms: string;
  evidenceTitle: string;
  partOf: string;
  // parts read one at a time (چار مسائل)
  partsTitle: string;
  partsIntro: string;
  masalaNo: (i: string) => string;
  partContents: string;
  nextPart: string;
  prevPart: string;
  allParts: string;
  // dossier
  dossierIntro: string;
  scenario: string;
  itemsTitle: (n: string) => string;
  itemOf: (i: string, n: string) => string;
  inThisItem: string;
  // questions (lib/questions.ts): the question is the site's wording, the answer is the book's
  qTitle: string;
  qIntro: string;
  qNav: string;
  qFromBook: string;
  qReadFull: string;
  qMore: string;
  qAll: string;
  // indexes
  masailTitle: string;
  masailIntro: string;
  termsTitle: string;
  termsIntro: string;
  mentionedIn: string;
  // search
  allBooks: string;
  filterBook: string;
  shortcut: string;
  inBook: (n: string) => string;
};

export const MODES: Record<Lang, ModeDict> = {
  ur: {
    tpl: {
      glossary: "اصطلاحات", term: "اصطلاح", reason: "وجہ", evidence: "عبارات", hurmat: "حرمت کا عنصر",
      violation: "خلافِ شرع امر", objection: "اشکال", answer: "جواب", law: "قانون", ruling: "حکم",
      comment: "تبصرہ", endorsement: "تقریظ", contract: "معاملہ", scenario: "صورت",
    },
    madhab: { hanafi: "فقہِ حنفی", maliki: "فقہِ مالکی", shafii: "فقہِ شافعی", hanbali: "فقہِ حنبلی" },
    pathTitle: "مطالعے کی ترتیب",
    pathIntro: "کتاب کی اپنی ترتیب: پہلے اصطلاحات اور اصول، پھر مسائل اور ان کے دلائل۔",
    minutes: (n) => `${n} منٹ`,
    stepOf: (i, n) => `${i} / ${n}`,
    done: "پڑھ لیا",
    lessons: (n) => `${n} اسباق`,
    glossaryTitle: "اصطلاحاتِ فقہیہ",
    glossaryIntro: "کتاب میں آنے والی بنیادی فقہی اصطلاحات، مصنف کے الفاظ میں۔",
    allTerms: "تمام اصطلاحات",
    evidenceTitle: "مذاہبِ اربعہ کی عبارات",
    partOf: "یہ حصہ اس بحث کا جزء ہے:",
    partsTitle: "مسائل",
    partsIntro: "ہر مسئلہ الگ پڑھیں: پہلے تمہیدی مباحث، پھر ایک ایک مسئلہ اپنی فہرست کے ساتھ۔",
    masalaNo: (i) => `مسئلہ ${i}`,
    partContents: "اس حصے کی فہرست",
    nextPart: "اگلا مسئلہ",
    prevPart: "پچھلا حصہ",
    allParts: "تمام مسائل",
    dossierIntro: "ایک معاملہ، اس کی صورت، اور اس کے خلافِ شرع امور ایک ایک کر کے۔",
    scenario: "معاملے کی صورت",
    itemsTitle: (n) => `خلافِ شرع امور (${n})`,
    itemOf: (i, n) => `امر ${i} از ${n}`,
    inThisItem: "اس امر کے اجزاء",
    qTitle: "کیا یہ جائز ہے؟",
    qIntro: "روزمرہ کے سوالات اور ان کا جواب کتابوں سے۔ سوال ہماری طرف سے ہے؛ جواب مؤلف کے اپنے الفاظ میں، صفحہ نمبر کے ساتھ۔",
    qNav: "سوالات",
    qFromBook: "کتاب سے، مؤلف کے الفاظ میں",
    qReadFull: "پوری بحث پڑھیں",
    qMore: "اسی موضوع پر مزید",
    qAll: "تمام سوالات",
    masailTitle: "مسائل کی فہرست",
    masailIntro: "تمام کتب کے مسائل، وجوہ اور خلافِ شرع امور ایک جگہ۔",
    termsTitle: "اصطلاحات",
    termsIntro: "ہر اصطلاح کی تعریف، اور جہاں جہاں کتب میں اس پر بحث آئی ہے۔",
    mentionedIn: "کتب میں ذکر",
    allBooks: "تمام کتب",
    filterBook: "کتاب",
    shortcut: "تلاش کے لیے / دبائیں",
    inBook: (n) => `${n} نتائج`,
  },
  en: {
    tpl: {
      glossary: "Terms", term: "Term", reason: "Reason", evidence: "Texts", hurmat: "Element of prohibition",
      violation: "Point against the Shariah", objection: "Objection", answer: "Answer", law: "Rule", ruling: "Ruling",
      comment: "Comment", endorsement: "Endorsement", contract: "Contract", scenario: "How it works",
    },
    madhab: { hanafi: "Hanafi", maliki: "Maliki", shafii: "Shafi'i", hanbali: "Hanbali" },
    pathTitle: "Reading path",
    pathIntro: "The book's own order: terms and principles first, then the issues and their proofs.",
    minutes: (n) => `${n} min`,
    stepOf: (i, n) => `${i} / ${n}`,
    done: "Read",
    lessons: (n) => `${n} lessons`,
    glossaryTitle: "Juristic terms",
    glossaryIntro: "The basic fiqh terms used in the book, in the author's words.",
    allTerms: "All terms",
    evidenceTitle: "Texts of the four schools",
    partOf: "This part belongs to:",
    partsTitle: "The issues",
    partsIntro: "Read one issue at a time: the introduction first, then each issue with its own contents.",
    masalaNo: (i) => `Issue ${i}`,
    partContents: "Contents of this part",
    nextPart: "Next issue",
    prevPart: "Previous part",
    allParts: "All issues",
    dossierIntro: "One contract, how it works, and its points against the Shariah one by one.",
    scenario: "How the contract works",
    itemsTitle: (n) => `Points against the Shariah (${n})`,
    itemOf: (i, n) => `Point ${i} of ${n}`,
    inThisItem: "Parts of this point",
    qTitle: "Is it permissible?",
    qIntro: "Everyday questions, answered from the books. The question is ours; the answer is the author's own words, with the page.",
    qNav: "Questions",
    qFromBook: "From the book, in the author's words",
    qReadFull: "Read the full discussion",
    qMore: "More on this",
    qAll: "All questions",
    masailTitle: "Index of issues",
    masailIntro: "Every issue, reason and point across the books, in one place.",
    termsTitle: "Terms",
    termsIntro: "Each term's definition, and where the books discuss it.",
    mentionedIn: "Discussed in",
    allBooks: "All books",
    filterBook: "Book",
    shortcut: "Press / to search",
    inBook: (n) => `${n} results`,
  },
  ar: {
    tpl: {
      glossary: "المصطلحات", term: "مصطلح", reason: "وجه", evidence: "النصوص", hurmat: "عنصر الحرمة",
      violation: "أمر مخالف للشرع", objection: "إشكال", answer: "جواب", law: "القاعدة", ruling: "الحكم",
      comment: "تعليق", endorsement: "تقريظ", contract: "العقد", scenario: "الصورة",
    },
    madhab: { hanafi: "الفقه الحنفي", maliki: "الفقه المالكي", shafii: "الفقه الشافعي", hanbali: "الفقه الحنبلي" },
    pathTitle: "ترتيب القراءة",
    pathIntro: "ترتيب الكتاب نفسه: المصطلحات والأصول أولاً، ثم المسائل وأدلتها.",
    minutes: (n) => `${n} دقيقة`,
    stepOf: (i, n) => `${i} / ${n}`,
    done: "قُرئ",
    lessons: (n) => `${n} دروس`,
    glossaryTitle: "المصطلحات الفقهية",
    glossaryIntro: "المصطلحات الفقهية الأساسية في الكتاب، بألفاظ المؤلف.",
    allTerms: "جميع المصطلحات",
    evidenceTitle: "نصوص المذاهب الأربعة",
    partOf: "هذا الجزء من:",
    partsTitle: "المسائل",
    partsIntro: "اقرأ كل مسألة على حدة: المباحث التمهيدية أولاً، ثم كل مسألة بفهرسها.",
    masalaNo: (i) => `المسألة ${i}`,
    partContents: "فهرس هذا الجزء",
    nextPart: "المسألة التالية",
    prevPart: "الجزء السابق",
    allParts: "جميع المسائل",
    dossierIntro: "عقد واحد، وصورته، والأمور المخالفة للشرع فيه واحداً واحداً.",
    scenario: "صورة العقد",
    itemsTitle: (n) => `الأمور المخالفة للشرع (${n})`,
    itemOf: (i, n) => `الأمر ${i} من ${n}`,
    inThisItem: "أجزاء هذا الأمر",
    qTitle: "هل هذا جائز؟",
    qIntro: "أسئلة يومية وجوابها من الكتب. السؤال منّا؛ والجواب بكلام المؤلف نفسه مع رقم الصفحة.",
    qNav: "الأسئلة",
    qFromBook: "من الكتاب، بكلام المؤلف",
    qReadFull: "اقرأ البحث كاملًا",
    qMore: "المزيد في هذا الموضوع",
    qAll: "كل الأسئلة",
    masailTitle: "فهرس المسائل",
    masailIntro: "جميع المسائل والوجوه والأمور في الكتب، في مكان واحد.",
    termsTitle: "المصطلحات",
    termsIntro: "تعريف كل مصطلح، ومواضع بحثه في الكتب.",
    mentionedIn: "ورد في",
    allBooks: "جميع الكتب",
    filterBook: "الكتاب",
    shortcut: "اضغط / للبحث",
    inBook: (n) => `${n} نتائج`,
  },
};

export const m = (lang: Lang) => MODES[lang];
