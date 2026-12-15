import type { Lang } from "./i18n";

/**
 * The maintainer's page (/services/): research in fiqh books, and making such books searchable.
 * Facts come from the README's Maintainer section. No phone or email here, by the owner's choice.
 */
export const MAINTAINER = {
  github: "https://github.com/Hassan-Memon",
  linkedin: "https://www.linkedin.com/in/hassan-memon-a109b3257/",
};

const URLS = {
  hadees: "https://tehqeqatehadees.com/",
  translate: "https://github.com/Hassan-Memon/ai-book-translator",
  agentmesh: "https://github.com/Hassan-Memon/agentmesh",
  truerate: "https://truerate.hassan-memon.workers.dev",
  all: "https://github.com/Hassan-Memon?tab=repositories",
};

type Item = { title: string; text: string };
type Work = { name: string; url: string; text: string };
type Content = {
  nav: string;
  name: string;
  title: string;
  description: string;
  intro: string;
  offerTitle: string;
  offers: Item[];
  backgroundTitle: string;
  background: string;
  workTitle: string;
  work: Work[];
  contactTitle: string;
  contact: string;
  note: string;
};

export const SERVICES: Record<Lang, Content> = {
  ur: {
    nav: "تحقیقی و تکنیکی خدمات",
    name: "محمد حسّان میمن",
    title: "فقہی تحقیق اور دینی کتب کی ڈیجیٹل اشاعت",
    description: "محمد حسّان میمن: عربی و اردو کتبِ فقہ میں تحقیق، اور دینی کتب کو تلاش کے قابل ویب سائٹ، ایپ اور تراجم کی صورت میں دنیا بھر تک پہنچانا۔",
    intro: "یہ ویب سائٹ محمد حسّان میمن نے بنائی ہے، جو حضرت مولانا مفتی احمد ممتاز صاحب مدظلہ کے شاگرد اور سافٹ ویئر انجینئر ہیں۔ اگر آپ کو کتابوں میں علمی تحقیق درکار ہو، یا آپ اپنی کتب اور تحقیقات کو اسی طرح آن لائن اور قابلِ تلاش بنانا چاہیں، تو دونوں کاموں کے لیے رابطہ کر سکتے ہیں۔",
    offerTitle: "کن کاموں کے لیے رابطہ کریں",
    offers: [
      { title: "کتابوں میں تحقیق", text: "کسی فقہی موضوع پر عربی اور اردو کتب سے عبارات اور حوالہ جات کی تلاش، اصل کتاب سے ان کا ملاپ اور ترتیب۔" },
      { title: "کتب کو آن لائن اور قابلِ تلاش بنانا", text: "مطبوعہ یا اسکین شدہ کتاب کو ایسی ویب سائٹ یا آف لائن ایپ میں ڈھالنا جس میں ہر مسئلے کا اپنا صفحہ اور لنک ہو، اور جسے گوگل اور دیگر سرچ انجن تلاش کر سکیں۔" },
      { title: "تراجم", text: "اردو، عربی اور انگریزی کے درمیان اے آئی کی مدد سے ترجمہ، جس میں فقہی اصطلاحات پوری کتاب میں یکساں رہتی ہیں۔ اشاعت سے پہلے کسی عالم کی نظرِ ثانی ضروری ہے۔" },
    ],
    backgroundTitle: "تعلیمی پس منظر",
    background: "مدرسہ ابن عباس کراچی میں علومِ اسلامیہ اور عربی کی تعلیم (۲۰۱۱ تا ۲۰۱۸)، اور دار الافتاء جامعہ خلفائے راشدین کراچی سے افتاء اور فقہ میں تخصص (۲۰۲۲ تا ۲۰۲۵)۔ غیر ملکی طلبہ کو عربی پڑھاتے ہیں، اور چار سال سے زائد عرصے سے سافٹ ویئر اور اے آئی کے شعبے میں کام کر رہے ہیں۔",
    workTitle: "چند کام",
    work: [
      { name: "تحقیقاتِ حدیث", url: URLS.hadees, text: "غیر معتبر روایات پر مفتی طارق امیر خان صاحب کی تحقیقات، روایت، باب، راوی اور صفحے کے لحاظ سے قابلِ تلاش۔ محمد حسّان میمن نے ۲۰۲۱ میں اس کی تجویز دی اور ۲۰۲۶ میں اسے ازسرِنو بنایا؛ ابتدائی تیاری اور اخراجات Techwards کے ذمے رہے۔" },
      { name: "TranslateBook AI", url: URLS.translate, text: "پوری کتاب کا ترجمہ کرنے والا اوپن سورس نظام: اسکین شدہ کتب کی او سی آر، اور ہر کتاب کی طے شدہ اصطلاحات۔" },
      { name: "AgentMesh", url: URLS.agentmesh, text: "اے آئی ایجنٹس کا اوپن سورس نظام، جس میں ہر تبدیلی انسان کی منظوری کے بعد ہی ہوتی ہے۔" },
      { name: "TrueRate", url: URLS.truerate, text: "کرنسی کے سودے میں ریٹ کے اندر چھپا ہوا خرچ دکھانے والا ٹول، اردو اور انگریزی میں۔" },
      { name: "GitHub", url: URLS.all, text: "دیگر اوپن سورس کام، مثلاً IntakeAgent اور OpenInfer۔" },
    ],
    contactTitle: "رابطہ",
    contact: "لنکڈ ان پر پیغام بھیجیں، اور لکھیں کہ کون سی کتاب یا موضوع ہے اور آپ کیا چاہتے ہیں۔ اردو، عربی اور انگریزی تینوں میں لکھ سکتے ہیں۔",
    note: "یہ خدمات محمد حسّان میمن کی ذاتی ہیں، حضرت مفتی صاحب یا جامعہ کی طرف سے نہیں۔ یہاں فتویٰ نہیں دیا جاتا؛ فتویٰ کے لیے کسی مستند دار الافتاء سے رجوع فرمائیں۔",
  },
  en: {
    nav: "Research and digital services",
    name: "Hassan Memon",
    title: "Fiqh Research and Digital Publishing of Islamic Books",
    description: "Hassan Memon: research in Arabic and Urdu fiqh books, and turning Islamic books into searchable websites, apps and translations that reach the whole world.",
    intro: "This website was built by Hassan Memon, a student of Hazrat Mawlana Mufti Ahmad Mumtaz Sahib (may Allah preserve him) and a software engineer. If you need scholarly research in the books, or want your own books and research online and searchable like this, you can get in touch for either.",
    offerTitle: "What you can ask for",
    offers: [
      { title: "Research in the books", text: "Finding passages and references on a fiqh topic in Arabic and Urdu works, checking them against the original book, and arranging them." },
      { title: "Putting books online and making them searchable", text: "Turning a printed or scanned book into a website or offline app where every issue has its own page and link, and which Google and other search engines can find." },
      { title: "Translation", text: "AI-assisted translation between Urdu, Arabic and English that keeps fiqh terms the same throughout a book. A scholar should review it before it is published." },
    ],
    backgroundTitle: "Background",
    background: "Islamic studies and Arabic at Madrasah Ibn e Abbas, Karachi (2011–2018), and an advanced qualification in Ifta and Fiqh from Dar ul Iftaa, Jamia Khulafa-e-Rashideen, Karachi (2022–2025). He teaches Arabic to international students and has worked in software and AI for more than four years.",
    workTitle: "Selected work",
    work: [
      { name: "Tehqeeqat-e-Hadees", url: URLS.hadees, text: "Mufti Tariq Amir Khan's research on unreliable narrations, searchable by narration, chapter, narrator and printed page. Hassan proposed it in 2021 and rebuilt it in 2026; Techwards built the first version and carries its running costs." },
      { name: "TranslateBook AI", url: URLS.translate, text: "An open-source system that translates whole books, with OCR for scanned pages and terminology settled once for each book." },
      { name: "AgentMesh", url: URLS.agentmesh, text: "An open-source system for running AI agents, where a person approves every change before it is made." },
      { name: "TrueRate", url: URLS.truerate, text: "A tool that shows the cost hidden inside the rate of a currency deal, in English and Urdu." },
      { name: "GitHub", url: URLS.all, text: "Other open-source work, including IntakeAgent and OpenInfer." },
    ],
    contactTitle: "Contact",
    contact: "Send a message on LinkedIn saying which book or topic it is and what you need. You can write in English, Urdu or Arabic.",
    note: "These services are Hassan Memon's own, not offered on behalf of Mufti Sahib or the Jamia. No fatwas are issued here; for a fatwa, please consult a recognised Dar ul Iftaa.",
  },
  ar: {
    nav: "خدمات البحث والنشر الرقمي",
    name: "محمد حسّان ميمن",
    title: "البحث الفقهي والنشر الرقمي للكتب الإسلامية",
    description: "محمد حسّان ميمن: البحث في كتب الفقه العربية والأردية، وتحويل الكتب الإسلامية إلى مواقع وتطبيقات وترجمات قابلة للبحث تصل إلى العالم كله.",
    intro: "أنشأ هذا الموقع محمد حسّان ميمن، وهو من تلاميذ فضيلة الشيخ المفتي أحمد ممتاز حفظه الله ومهندس برمجيات. فإن احتجتم إلى بحث علمي في الكتب، أو أردتم نشر كتبكم وبحوثكم على الشبكة بحيث يسهل البحث فيها كما في هذا الموقع، فيمكنكم التواصل معه في الأمرين.",
    offerTitle: "مجالات العمل",
    offers: [
      { title: "البحث في الكتب", text: "جمع النصوص والإحالات في موضوع فقهي من الكتب العربية والأردية، ومقابلتها على الكتاب الأصلي وترتيبها." },
      { title: "نشر الكتب على الشبكة وتيسير البحث فيها", text: "تحويل الكتاب المطبوع أو المصوَّر إلى موقع أو تطبيق يعمل دون اتصال، لكل مسألة فيه صفحة ورابط مستقلان، وتصل إليه محركات البحث مثل جوجل." },
      { title: "الترجمة", text: "الترجمة بين الأردية والعربية والإنجليزية بمساعدة الذكاء الاصطناعي، مع توحيد المصطلحات الفقهية في الكتاب كله. وينبغي أن يراجعها أحد أهل العلم قبل النشر." },
    ],
    backgroundTitle: "الخلفية العلمية",
    background: "درس العلوم الإسلامية والعربية في مدرسة ابن عباس بكراتشي (2011–2018)، ثم تخصص في الإفتاء والفقه في دار الإفتاء بجامعة الخلفاء الراشدين بكراتشي (2022–2025). ويدرّس العربية للطلاب من خارج باكستان، ويعمل في البرمجيات والذكاء الاصطناعي منذ أكثر من أربع سنوات.",
    workTitle: "من الأعمال",
    work: [
      { name: "تحقيقات حديث", url: URLS.hadees, text: "بحوث المفتي طارق أمير خان في الروايات غير المعتبرة، ويمكن البحث فيها بالرواية والباب والراوي والصفحة المطبوعة. اقترح محمد حسّان المشروع عام 2021 وأعاد بناءه عام 2026، وتولّت شركة Techwards بناء نسخته الأولى وتتحمل تكاليف تشغيله." },
      { name: "TranslateBook AI", url: URLS.translate, text: "نظام مفتوح المصدر لترجمة الكتب كاملة، مع التعرف الضوئي على الصفحات المصورة وضبط المصطلحات لكل كتاب." },
      { name: "AgentMesh", url: URLS.agentmesh, text: "نظام مفتوح المصدر لتشغيل وكلاء الذكاء الاصطناعي، لا يُجرى فيه أي تغيير إلا بموافقة إنسان." },
      { name: "TrueRate", url: URLS.truerate, text: "أداة تُظهر التكلفة الخفية في سعر صرف العملات، بالإنجليزية والأردية." },
      { name: "GitHub", url: URLS.all, text: "أعمال أخرى مفتوحة المصدر، منها IntakeAgent وOpenInfer." },
    ],
    contactTitle: "التواصل",
    contact: "أرسلوا رسالة عبر لينكدإن تذكرون فيها الكتاب أو الموضوع وما تحتاجون إليه، بالعربية أو الأردية أو الإنجليزية.",
    note: "هذه الخدمات يقدمها محمد حسّان ميمن بصفته الشخصية، لا نيابةً عن فضيلة المفتي ولا عن الجامعة. ولا تصدر هنا فتاوى؛ فمن أراد فتوى فليرجع إلى دار إفتاء معتمدة.",
  },
};
