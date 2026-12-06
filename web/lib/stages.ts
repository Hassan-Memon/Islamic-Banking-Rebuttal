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
