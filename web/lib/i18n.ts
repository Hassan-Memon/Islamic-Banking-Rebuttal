/**
 * Languages of the site. Urdu is the original; English and Arabic are translations.
 * URLs: /ur/…, /en/…, /ar/… (docs/PLAN.md §7). Every interface string lives here, so a page
 * never mixes languages by accident.
 */

export const LANGS = ["ur", "en", "ar"] as const;
export type Lang = (typeof LANGS)[number];

export const isLang = (s: string): s is Lang => (LANGS as readonly string[]).includes(s);

export const META: Record<Lang, { dir: "rtl" | "ltr"; name: string; ogLocale: string }> = {
  ur: { dir: "rtl", name: "اردو", ogLocale: "ur_PK" },
  en: { dir: "ltr", name: "English", ogLocale: "en_GB" },
  ar: { dir: "rtl", name: "العربية", ogLocale: "ar_SA" },
};

/** Site path for a language: href("en", "/books/x/") → "/en/books/x/". */
export function href(lang: Lang, path = "/"): string {
  return `/${lang}${path.startsWith("/") ? path : `/${path}`}`;
}

const URDU_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Numbers in the digits each language's readers expect. */
/** A count already in the page's digits («۱», «١» or «1») that is one: for singular labels. */
const one = (n: string) => /^[1۱١]$/.test(n);

export function digits(n: number | string, lang: Lang): string {
  const set = lang === "ur" ? URDU_DIGITS : lang === "ar" ? ARABIC_DIGITS : null;
  return set ? String(n).replace(/[0-9]/g, (d) => set[Number(d)]) : String(n);
}

type Dict = {
  siteName: string;
  tagline: string;
  skip: string;
  nav: { home: string; books: string; search: string; about: string };
  navLabel: string;
  langLabel: string;
  footerAdabTitle: string;
  footerAdab: string;
  footerPages: string;
  breadcrumb: string;
  // home
  searchPlaceholder: string;
  searchButton: string;
  chips: string[];
  stats: { books: string; issues: string; arabic: string; references: string };
  statsLabel: string;
  booksHeading: string;
  whatsHere: string;
  features: { key: "books" | "search" | "method" | "adab"; title: string; text: string }[];
  // books
  libraryTitle: string;
  libraryIntro: string;
  libraryDescription: string;
  issuesCount: (n: string) => string;
  sectionsCount: (n: string, issues: string) => string;
  by: string;
  reviewOf: (title: string) => string;
  startReading: string;
  downloads: string;
  downloadKinds: { pdf: string; docx: string };
  downloadNote: string;
  langNames: Record<Lang, string>;
  alsoIn: string;
  contents: string;
  issuesOpen: (n: string) => string;
  /** A row's sub-headings that are not all مسائل (an اقول, a عبارت): counted without calling them issues. */
  subsOpen: (n: string) => string;
  /** Book page of a review: the short list of its main parts, and the full contents under it. */
  inThisBook: string;
  endorsements: string;
  otherTopics: string;
  fullContents: (n: string) => string;
  /** The side index (components/SideIndex.tsx). Counts take a number: plural forms differ by language. */
  toc: {
    count: (n: number) => string;
    open: string;
    close: string;
    filter: string;
    noMatch: string;
    clear: string;
    prev: string;
    next: string;
    thisSection: string;
    wholeBook: string;
    progress: (pct: number) => string;
    read: string;
    continueReading: string;
  };
  // reader
  quotation: string;
  review: string;
  page: string;
  full: string;
  headingsOnly: string;
  viewLabel: string;
  prev: string;
  next: string;
  chapterIssues: string;
  emptySection: string;
  copy: string;
  copied: string;
  share: { share: string; copied: string; print: string; source: string };
  arabicQuotes: { label: string; full: string; short: string };
  controls: { smaller: string; larger: string; theme: { light: string; sepia: string; dark: string } };
  translationNotice: string;
  staleNotice: string;
  showTranslation: string;
  translationOff: string;
  showOriginal: string;
  originalLabel: string;
  untranslated: string;
  // corrections
  correction: { open: string; what: string; contact: string; send: string; sending: string; close: string; thanks: string; error: string };
  // search
  searchTitle: string;
  searchDescription: string;
  searchUnavailable: string;
  results: (q: string, n: number) => string;
  // about / 404
  aboutTitle: string;
  aboutDescription: string;
  notFoundTitle: string;
  notFoundText: string;
  translationsOf: string;
};

export const DICT: Record<Lang, Dict> = {
  ur: {
    siteName: "«غیر سودی بینکاری» ایک منصفانہ علمی جائزہ",
    tagline: "مفتی احمد ممتاز صاحب کی تحقیقات: مروجہ اسلامی بینکاری کے مسائل پر دلائل کی روشنی میں علمی جائزہ",
    skip: "مواد پر جائیں",
    nav: { home: "صفحۂ اول", books: "کتب خانہ", search: "تلاش", about: "تعارف" },
    navLabel: "مرکزی",
    langLabel: "زبان",
    footerAdabTitle: "ادب و احترام",
    footerAdab: "یہاں مقصود شخصیات نہیں بلکہ مسائل پر دلائل کی روشنی میں غور ہے۔ تمام اکابر کا احترام ملحوظ ہے۔ کسی عبارت میں غلطی نظر آئے تو ہر صفحے پر موجود «تصحیح بھیجیں» سے مطلع فرمائیں۔",
    footerPages: "اہم صفحات",
    breadcrumb: "راستہ",
    searchPlaceholder: "کوئی لفظ یا عبارت لکھیں، مثلاً: سیکورٹی ڈپازٹ",
    searchButton: "تلاش کریں",
    chips: ["مضاربت", "اجارہ", "مرابحہ", "سیکورٹی ڈپازٹ", "التزامِ تصدق", "تکافل", "کرنٹ اکاؤنٹ", "رأس المال"],
    stats: { books: "کتب", issues: "مسائل", arabic: "عربی عبارات", references: "حوالہ جات" },
    statsLabel: "اعداد و شمار",
    booksHeading: "کتب",
    whatsHere: "یہاں کیا ہے؟",
    features: [
      { key: "books", title: "کتب خانہ", text: "تمام کتب آن لائن، ہر مسئلہ الگ صفحے پر۔" },
      { key: "search", title: "تلاش", text: "کسی بھی لفظ یا عبارت سے متعلقہ مقام تلاش کریں۔" },
      { key: "method", title: "اسلوب", text: "پہلے اصل اقتباس، پھر اس پر دلائل کے ساتھ جائزہ۔" },
      { key: "adab", title: "ادب و احترام", text: "بحث مسئلے پر ہے، شخصیات کا احترام ملحوظ ہے۔" },
    ],
    libraryTitle: "کتب خانہ",
    libraryIntro: "کتابیں آن لائن پڑھیں — ہر مسئلہ الگ صفحے پر، فہرست اور حوالہ جات کے ساتھ۔",
    libraryDescription: "مفتی احمد ممتاز صاحب کی کتب: آن لائن پڑھیں اور ڈاؤن لوڈ کریں۔",
    issuesCount: (n) => `${n} مسائل`,
    sectionsCount: (n, i) => `${n} عنوانات · ${i} مسائل`,
    by: "تالیف",
    reviewOf: (t) => `کتاب «${t}» کی عبارات پر دلائل کی روشنی میں علمی جائزہ`,
    startReading: "پڑھنا شروع کریں",
    downloads: "ڈاؤن لوڈ",
    downloadKinds: { pdf: "PDF", docx: "Word" },
    downloadNote: "Word فائل میں ہر صفحہ مطبوعہ کتاب کے اسی صفحے کے مطابق ہے۔",
    langNames: { ur: "اردو", en: "انگریزی", ar: "عربی" },
    alsoIn: "یہ کتاب ان زبانوں میں بھی:",
    contents: "فہرستِ مضامین",
    issuesOpen: (n) => (one(n) ? `${n} مسئلہ` : `${n} مسائل`),
    subsOpen: (n) => (one(n) ? `${n} ذیلی عنوان` : `${n} ذیلی عنوانات`),
    inThisBook: "اس کتاب میں",
    endorsements: "تقاریظ",
    otherTopics: "دیگر مباحث",
    fullContents: (n) => `مکمل فہرستِ مضامین · ${n} عنوانات`,
    toc: {
      count: (n) => `${digits(n, "ur")} ${n === 1 ? "عنوان" : "عنوانات"}`,
      open: "فہرست کھولیں",
      close: "فہرست بند کریں",
      filter: "فہرست میں تلاش",
      noMatch: "کوئی عنوان نہیں ملا",
      clear: "صاف کریں",
      prev: "پچھلا حصہ",
      next: "اگلا حصہ",
      thisSection: "یہ حصہ",
      wholeBook: "پوری کتاب",
      progress: (pct) => `${digits(pct, "ur")}٪ پڑھا گیا`,
      read: "پڑھا ہوا",
      continueReading: "جہاں چھوڑا تھا وہیں سے پڑھیں",
    },
    quotation: "اقتباس",
    review: "جائزہ",
    page: "صفحہ",
    full: "مکمل",
    headingsOnly: "صرف عنوانات",
    viewLabel: "انداز",
    prev: "→ سابقہ",
    next: "اگلا ←",
    chapterIssues: "اس باب کے مسائل",
    emptySection: "اس حصے میں ابھی متن شامل نہیں۔",
    copy: "حوالے کے ساتھ نقل کریں",
    copied: "نقل ہو گیا",
    controls: { smaller: "متن چھوٹا کریں", larger: "متن بڑا کریں", theme: { light: "روشن انداز", sepia: "سیپیا انداز", dark: "تاریک انداز" } },
    arabicQuotes: { label: "عربی عبارات", full: "مکمل", short: "مختصر" },
    share: { share: "شیئر کریں", copied: "لنک نقل ہو گیا", print: "پرنٹ", source: "ماخذ" },
    translationNotice: "",
    staleNotice: "",
    showTranslation: "ترجمہ",
    translationOff: "بغیر ترجمہ",
    showOriginal: "",
    originalLabel: "",
    untranslated: "",
    correction: {
      open: "تصحیح بھیجیں", what: "کس عبارت میں کیا غلطی ہے؟", contact: "رابطہ (اختیاری)", send: "بھیجیں",
      sending: "بھیجا جا رہا ہے…", close: "بند کریں", thanks: "جزاکم اللہ خیرا — آپ کی تصحیح موصول ہو گئی۔",
      error: "ابھی نہیں بھیجا جا سکا، کچھ دیر بعد دوبارہ کوشش کریں۔",
    },
    searchTitle: "تلاش",
    searchDescription: "تمام کتب میں کسی لفظ یا عبارت کی تلاش۔",
    searchUnavailable: "تلاش کا انڈیکس ویب سائٹ کی تعمیر (build) کے بعد دستیاب ہوتا ہے۔",
    results: (q, n) => `«${q}» کے لیے ${n ? `${digits(n, "ur")} نتائج` : "کوئی نتیجہ نہیں ملا"}`,
    aboutTitle: "تعارف",
    aboutDescription: "اس ویب سائٹ کا مقصد، اسلوب اور ادب و احترام کے اصول۔",
    notFoundTitle: "صفحہ نہیں ملا",
    notFoundText: "یہ صفحہ موجود نہیں یا منتقل ہو چکا ہے۔",
    translationsOf: "ترجمے",
  },
  en: {
    // The main book's title plus the words English readers search for. Pages treat a site name that
    // starts with a book's title as that book (books/[book] and [section] titles).
    siteName: "“Non-Interest Banking”: A Fair Scholarly Review of Islamic Banking",
    tagline: "The research of Mufti Ahmad Mumtaz: a scholarly review, on the evidence, of the issues in prevailing Islamic banking",
    skip: "Skip to content",
    nav: { home: "Home", books: "Library", search: "Search", about: "About" },
    navLabel: "Main",
    langLabel: "Language",
    footerAdabTitle: "Courtesy and respect",
    footerAdab: "The aim here is to weigh the issues on their evidence, not to discuss persons. All the senior scholars are held in respect. If you find an error in any passage, please tell us with “Send a correction” on every page.",
    footerPages: "Pages",
    breadcrumb: "Breadcrumb",
    searchPlaceholder: "Type a word or phrase, e.g. security deposit",
    searchButton: "Search",
    chips: ["mudarabah", "ijarah", "murabahah", "security deposit", "iltizam al-tasadduq", "takaful", "current account", "riba"],
    stats: { books: "Books", issues: "Issues", arabic: "Arabic texts", references: "References" },
    statsLabel: "Figures",
    booksHeading: "Books",
    whatsHere: "What is here?",
    features: [
      { key: "books", title: "Library", text: "The books online, each issue on its own page." },
      { key: "search", title: "Search", text: "Find any word or phrase across the books." },
      { key: "method", title: "Method", text: "First the quoted passage, then the review with its evidence." },
      { key: "adab", title: "Courtesy", text: "The discussion is about the issue; every scholar is respected." },
    ],
    libraryTitle: "Library",
    libraryIntro: "Read the books online — each issue on its own page, with the contents and references.",
    libraryDescription: "The books of Mufti Ahmad Mumtaz in English translation: read online and download.",
    issuesCount: (n) => `${n} issues`,
    sectionsCount: (n, i) => `${n} sections · ${i} issues`,
    by: "By",
    reviewOf: (t) => `A scholarly review, on the evidence, of passages of the book “${t}”`,
    startReading: "Start reading",
    downloads: "Downloads",
    downloadKinds: { pdf: "PDF", docx: "Word" },
    downloadNote: "In the Word files each page matches the same page of the printed book.",
    langNames: { ur: "Urdu (original)", en: "English", ar: "Arabic" },
    alsoIn: "This book is also available in:",
    contents: "Contents",
    issuesOpen: (n) => (one(n) ? `${n} issue` : `${n} issues`),
    subsOpen: (n) => (one(n) ? `${n} subsection` : `${n} subsections`),
    inThisBook: "In this book",
    endorsements: "Endorsements",
    otherTopics: "Further discussions",
    fullContents: (n) => `Full contents · ${n} sections`,
    toc: {
      count: (n) => `${n} ${n === 1 ? "entry" : "entries"}`,
      open: "Open contents",
      close: "Close contents",
      filter: "Filter contents",
      noMatch: "No heading matches",
      clear: "Clear",
      prev: "Previous section",
      next: "Next section",
      thisSection: "This section",
      wholeBook: "Whole book",
      progress: (pct) => `${pct}% read`,
      read: "Read",
      continueReading: "Continue where you left off",
    },
    quotation: "Quotation",
    review: "Review",
    page: "p.",
    full: "Full text",
    headingsOnly: "Headings only",
    viewLabel: "View",
    prev: "← Previous",
    next: "Next →",
    chapterIssues: "Issues in this chapter",
    emptySection: "No text has been added to this section yet.",
    copy: "Copy with reference",
    copied: "Copied",
    controls: { smaller: "Smaller text", larger: "Larger text", theme: { light: "Light theme", sepia: "Sepia theme", dark: "Dark theme" } },
    arabicQuotes: { label: "Arabic quotes", full: "Full", short: "Short" },
    share: { share: "Share", copied: "Link copied", print: "Print", source: "Source" },
    translationNotice: "AI translation from the Urdu, not yet reviewed by a scholar — the Urdu original is authoritative. If you spot a mistake or a better wording, please tell us with “Send a correction”; every suggestion is read.",
    staleNotice: "The Urdu text was corrected after this translation — it may be outdated.",
    showTranslation: "Translation",
    translationOff: "Off",
    showOriginal: "Show Urdu original",
    originalLabel: "Urdu original",
    untranslated: "Not yet translated — Urdu original shown.",
    correction: {
      open: "Send a correction", what: "Which passage has which error?", contact: "Contact (optional)", send: "Send",
      sending: "Sending…", close: "Close", thanks: "Thank you — your correction has been received.",
      error: "It could not be sent just now; please try again a little later.",
    },
    searchTitle: "Search",
    searchDescription: "Search for a word or phrase across the translated books.",
    searchUnavailable: "The search index is available after the site has been built.",
    results: (q, n) => (n ? `${n} results for “${q}”` : `No results for “${q}”`),
    aboutTitle: "About",
    aboutDescription: "The purpose of this website, its method, and its principles of courtesy.",
    notFoundTitle: "Page not found",
    notFoundText: "This page does not exist or has moved.",
    translationsOf: "Translations",
  },
  ar: {
    siteName: "«المصرفية غير الربوية»: دراسة علمية منصفة",
    tagline: "بحوث فضيلة الشيخ المفتي أحمد ممتاز: دراسة علمية لمسائل المصرفية الإسلامية السائدة في ضوء الأدلة",
    skip: "انتقل إلى المحتوى",
    nav: { home: "الرئيسية", books: "المكتبة", search: "البحث", about: "تعريف" },
    navLabel: "الرئيسية",
    langLabel: "اللغة",
    footerAdabTitle: "الأدب والاحترام",
    footerAdab: "المقصود هنا النظر في المسائل في ضوء الأدلة، لا الكلام في الأشخاص، مع حفظ مقام الأكابر جميعًا. وإن وجدتم خطأً في عبارة فأخبرونا عن طريق «إرسال تصحيح» في كل صفحة.",
    footerPages: "صفحات",
    breadcrumb: "مسار الصفحة",
    searchPlaceholder: "اكتب كلمة أو عبارة، مثل: التأمين النقدي",
    searchButton: "ابحث",
    chips: ["المضاربة", "الإجارة", "المرابحة", "التأمين النقدي", "الالتزام بالتصدق", "التكافل", "الحساب الجاري", "الربا"],
    stats: { books: "كتب", issues: "مسائل", arabic: "نصوص عربية", references: "مراجع" },
    statsLabel: "أرقام",
    booksHeading: "الكتب",
    whatsHere: "ماذا في الموقع؟",
    features: [
      { key: "books", title: "المكتبة", text: "الكتب على الشبكة، وكل مسألة في صفحة مستقلة." },
      { key: "search", title: "البحث", text: "ابحث عن أي كلمة أو عبارة في الكتب." },
      { key: "method", title: "المنهج", text: "النص المقتبس أولًا، ثم التعقيب عليه بالأدلة." },
      { key: "adab", title: "الأدب", text: "البحث في المسألة، مع احترام أهل العلم جميعًا." },
    ],
    libraryTitle: "المكتبة",
    libraryIntro: "اقرأ الكتب على الشبكة — كل مسألة في صفحة مستقلة، مع الفهرس والمراجع.",
    libraryDescription: "كتب فضيلة الشيخ المفتي أحمد ممتاز مترجمة إلى العربية: للقراءة والتنزيل.",
    issuesCount: (n) => `${n} مسألة`,
    sectionsCount: (n, i) => `${n} عنوانًا · ${i} مسألة`,
    by: "تأليف",
    reviewOf: (t) => `دراسة علمية في ضوء الأدلة لعبارات كتاب «${t}»`,
    startReading: "ابدأ القراءة",
    downloads: "التنزيل",
    downloadKinds: { pdf: "PDF", docx: "Word" },
    downloadNote: "في ملفات Word تطابق كل صفحةٍ الصفحةَ نفسها من الكتاب المطبوع.",
    langNames: { ur: "الأردية (الأصل)", en: "الإنجليزية", ar: "العربية" },
    alsoIn: "هذا الكتاب متاح أيضًا بـ:",
    contents: "فهرس الموضوعات",
    issuesOpen: (n) => `${n} مسألة`,
    subsOpen: (n) => (one(n) ? "عنوان فرعي واحد" : `${n} عناوين فرعية`),
    inThisBook: "في هذا الكتاب",
    endorsements: "التقريظات",
    otherTopics: "مباحث أخرى",
    fullContents: (n) => `الفهرس الكامل · ${n} عنوانًا`,
    toc: {
      count: (n) => {
        const d = digits(n, "ar");
        if (n === 1) return "عنوان واحد";
        if (n === 2) return "عنوانان";
        if (n % 100 >= 3 && n % 100 <= 10) return `${d} عناوين`;
        return `${d} عنوانًا`;
      },
      open: "افتح الفهرس",
      close: "أغلق الفهرس",
      filter: "ابحث في الفهرس",
      noMatch: "لا يوجد عنوان مطابق",
      clear: "امسح",
      prev: "القسم السابق",
      next: "القسم التالي",
      thisSection: "هذا القسم",
      wholeBook: "الكتاب كله",
      progress: (pct) => `قُرئ ${digits(pct, "ar")}٪`,
      read: "مقروء",
      continueReading: "تابع القراءة من حيث توقفت",
    },
    quotation: "الاقتباس",
    review: "التعقيب",
    page: "ص",
    full: "النص كاملًا",
    headingsOnly: "العناوين فقط",
    viewLabel: "العرض",
    prev: "→ السابق",
    next: "التالي ←",
    chapterIssues: "مسائل هذا الباب",
    emptySection: "لم يُضف نصٌّ إلى هذا القسم بعد.",
    copy: "انسخ مع المرجع",
    copied: "تم النسخ",
    controls: { smaller: "تصغير النص", larger: "تكبير النص", theme: { light: "الوضع الفاتح", sepia: "وضع السيبيا", dark: "الوضع الداكن" } },
    arabicQuotes: { label: "النصوص العربية", full: "كاملة", short: "مختصرة" },
    share: { share: "مشاركة", copied: "نُسخ الرابط", print: "طباعة", source: "المصدر" },
    translationNotice: "ترجمةٌ آليةٌ عن الأردية بالذكاء الاصطناعي، لم يراجعها بعدُ أحدُ أهل العلم، والأصل الأردي هو المعتمد. إن وجدتَ خطأً أو صياغةً أدق فأرسلها إلينا عبر «إرسال تصحيح»؛ فكلُّ اقتراحٍ يُقرأ.",
    staleNotice: "صُحّح النص الأردي بعد هذه الترجمة — فقد تكون قديمة.",
    showTranslation: "الترجمة",
    translationOff: "إخفاء",
    showOriginal: "أظهر الأصل الأردي",
    originalLabel: "الأصل الأردي",
    untranslated: "لم يُترجم بعد — يُعرض الأصل الأردي.",
    correction: {
      open: "إرسال تصحيح", what: "ما الخطأ، وفي أي عبارة؟", contact: "وسيلة التواصل (اختياري)", send: "أرسل",
      sending: "جارٍ الإرسال…", close: "إغلاق", thanks: "جزاكم الله خيرًا — وصلنا تصحيحكم.",
      error: "تعذّر الإرسال الآن، فأعيدوا المحاولة بعد قليل.",
    },
    searchTitle: "البحث",
    searchDescription: "البحث عن كلمة أو عبارة في الكتب المترجمة.",
    searchUnavailable: "فهرس البحث متاح بعد بناء الموقع.",
    results: (q, n) => (n ? `${digits(n, "ar")} نتيجة لـ «${q}»` : `لا نتائج لـ «${q}»`),
    aboutTitle: "تعريف",
    aboutDescription: "غاية هذا الموقع ومنهجه وآداب الحوار فيه.",
    notFoundTitle: "الصفحة غير موجودة",
    notFoundText: "هذه الصفحة غير موجودة أو نُقلت.",
    translationsOf: "الترجمات",
  },
};

export const t = (lang: Lang) => DICT[lang];
