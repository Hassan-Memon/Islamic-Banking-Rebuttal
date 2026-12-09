/**
 * Learning-path stages for primer books: the section titles (as printed) where each stage begins.
 * Editorial, so it lives here rather than being guessed from headings. A stage runs from its
 * starting section to the next stage's; sections before the first stage join the first.
 * Titles match after quote marks and ornaments are dropped and letter forms folded.
 */
export const STAGES: Record<string, string[]> = {
  "chaar-masail": [
    "عرضِ مؤلف",
    "تمہید",
    "اصطلاحاتِ فقہیہ",
    "عقدِ مضاربت اور اس کے بنیادی اصول",
    "مروجہ اسلامی بینکاری کا فقہی و تحقیقی جائزہ",
    "مروجہ تکافل اور شرعی وقف",
    "ڈیجیٹل تصویر کی حرمت کی مختصر تفصیل",
    "کرنسی نوٹ کی فقہی حیثیت",
  ],
};

/**
 * Parts of a book that are read one at a time: each has its own page with only its own contents,
 * and the reader moves on to the next part from there. Editorial, like the stages: `start` is the
 * section title (as printed) where the part begins; sections before the first part join it.
 * چار مسائل: an introduction (author's note, تمہید, اصطلاحات), then the four مسائل of its subtitle.
 */
export type PartDef = { start: string; title: Record<"ur" | "en" | "ar", string>; masala: boolean };

export const PARTS: Record<string, PartDef[]> = {
  "chaar-masail": [
    { start: "عرضِ مؤلف", masala: false, title: { ur: "تمہیدی مباحث", en: "Introduction", ar: "مباحث تمهيدية" } },
    { start: "عقدِ مضاربت اور اس کے بنیادی اصول", masala: true, title: { ur: "بینکاری", en: "Banking", ar: "المصرفية" } },
    { start: "مروجہ تکافل اور شرعی وقف", masala: true, title: { ur: "تکافل", en: "Takaful", ar: "التكافل" } },
    { start: "ڈیجیٹل تصویر کی حرمت کی مختصر تفصیل", masala: true, title: { ur: "ڈیجیٹل تصویر", en: "Digital images", ar: "الصورة الرقمية" } },
    { start: "کرنسی نوٹ کی فقہی حیثیت", masala: true, title: { ur: "کرنسی و ہنڈی", en: "Currency and hundi", ar: "العملة والحوالة" } },
  ],
};
