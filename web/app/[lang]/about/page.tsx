import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { href, isLang, LANGS, t, type Lang } from "@/lib/i18n";

type Content = {
  intro: string;
  methodTitle: string;
  method: string;
  quote: string;
  review: string;
  adabTitle: string;
  adab: string;
  textTitle: string;
  text: string;
  translationTitle: string;
  translation: string;
};

const CONTENT: Record<Lang, Content> = {
  ur: {
    intro: "یہ ویب سائٹ حضرت مولانا مفتی احمد ممتاز صاحب مدظلہ کی تحقیقات کو عام کرنے کے لیے ہے، جن میں مروجہ اسلامی بینکاری کے مسائل کا فقہ حنفی اور ائمہ اربعہ کے اصولوں کی روشنی میں علمی جائزہ لیا گیا ہے۔",
    methodTitle: "اسلوب",
    method: "ہر مسئلے میں پہلے متعلقہ کتاب کا اصل اقتباس دیا جاتا ہے، پھر اس پر دلائل کے ساتھ جائزہ۔ دونوں کو الگ رنگ اور الگ عنوان سے ممتاز کیا گیا ہے:",
    quote: "زیرِ بحث کتاب کی اصل عبارت، حوالے کے ساتھ۔",
    review: "اس عبارت پر دلائل کی روشنی میں علمی گفتگو۔",
    adabTitle: "ادب و احترام",
    adab: "یہاں مقصود شخصیات پر گفتگو نہیں بلکہ مسئلے کو دلائل کی بنیاد پر دیکھنا ہے۔ کسی بڑی شخصیت کی رائے کا احترام اپنی جگہ، لیکن مسئلے میں ترجیح دلیل کو ہے۔ تمام اکابر کے لیے وہی القاب استعمال کیے گئے ہیں جو کتاب میں ہیں۔",
    textTitle: "متن کی صحت",
    text: "کتب کا متن اصل مطبوعہ نسخوں سے لیا گیا ہے اور ہر صفحہ اصل سے ملا کر جانچا جاتا ہے۔ کسی غلطی کی نشاندہی ہر صفحے پر «تصحیح بھیجیں» سے فرمائیں۔",
    translationTitle: "تراجم",
    translation: "انگریزی اور عربی تراجم اردو متن سے پیراگراف بہ پیراگراف کیے گئے ہیں: قرآن، حدیث اور فقہ کی عربی عبارات جوں کی توں رکھی گئی ہیں، اور ہر صفحے کا ترجمہ ایک دوسرے نظرِ ثانی کرنے والے نے اصل سے ملا کر جانچا ہے۔ جب تک کوئی عالم ترجمے کی منظوری نہ دے، ترجمے کے صفحے پر اس کی وضاحت لکھی رہتی ہے؛ معتبر اصل اردو متن ہی ہے۔",
  },
  en: {
    intro: "This website makes available the research of Hazrat Mawlana Mufti Ahmad Mumtaz Sahib (may Allah preserve him), in which the issues of prevailing Islamic banking are reviewed in the light of Hanafi fiqh and the principles of the four Imams.",
    methodTitle: "Method",
    method: "For each issue, the original passage of the book under discussion is given first, then the review of it with its evidence. The two are distinguished by a separate colour and a separate label:",
    quote: "The original wording of the book under discussion, with its reference.",
    review: "The scholarly discussion of that passage in the light of the evidence.",
    adabTitle: "Courtesy and respect",
    adab: "The aim here is not to discuss persons but to look at the issue on the basis of the evidence. The opinion of a great scholar is held in respect; in the issue itself, precedence belongs to the evidence. All the senior scholars are given the same honorifics the book gives them.",
    textTitle: "Accuracy of the text",
    text: "The text of the books is taken from the original printed editions, and every page is checked against the original. Please point out any error with “Send a correction” on each page.",
    translationTitle: "The translations",
    translation: "The English and Arabic translations were made from the Urdu text paragraph by paragraph. The Arabic texts of the Qur'an, hadith and fiqh are kept exactly as they are, with their meaning given in English, and every page of the translation was checked against the original by a second reviewer. Until a scholar approves a translation, its pages say so; the Urdu original is the authoritative text.",
  },
  ar: {
    intro: "يهدف هذا الموقع إلى نشر بحوث فضيلة الشيخ المفتي أحمد ممتاز حفظه الله، التي تناولت مسائل المصرفية الإسلامية السائدة بالدراسة العلمية في ضوء الفقه الحنفي وأصول الأئمة الأربعة.",
    methodTitle: "المنهج",
    method: "في كل مسألة يُذكر أولًا النص الأصلي من الكتاب محلّ البحث، ثم التعقيب عليه بالأدلة، ويُميَّز كلٌّ منهما بلون مستقل وعنوان مستقل:",
    quote: "العبارة الأصلية للكتاب محلّ البحث، مع مرجعها.",
    review: "المناقشة العلمية لتلك العبارة في ضوء الأدلة.",
    adabTitle: "الأدب والاحترام",
    adab: "ليس المقصود هنا الكلام في الأشخاص، وإنما النظر في المسألة على أساس الدليل؛ فرأي العالم الكبير محترمٌ في موضعه، ولكن الترجيح في المسألة للدليل. وقد ذُكر الأكابر جميعًا بالألقاب نفسها التي ذكرهم بها الكتاب.",
    textTitle: "صحة النص",
    text: "نصوص الكتب مأخوذة من الطبعات الأصلية، وتُراجَع كل صفحة على الأصل. ونرجو التنبيه على أي خطأ عن طريق «إرسال تصحيح» في كل صفحة.",
    translationTitle: "الترجمات",
    translation: "تُرجمت النصوص إلى الإنجليزية والعربية عن الأصل الأردي فقرةً فقرة، وأُبقيت نصوص القرآن والحديث والفقه العربية على حالها، وراجع كلَّ صفحة من الترجمة على الأصل مراجعٌ ثانٍ. وما لم يعتمد الترجمةَ أحدُ أهل العلم يُنبَّه على ذلك في صفحاتها؛ والأصل الأردي هو النص المعتمد.",
  },
};

export async function generateMetadata({ params }: PageProps<"/[lang]/about">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const d = t(lang);
  return {
    title: d.aboutTitle,
    description: d.aboutDescription,
    alternates: { canonical: href(lang, "/about/"), languages: Object.fromEntries(LANGS.map((l) => [l, href(l, "/about/")])) },
  };
}

export default async function AboutPage({ params }: PageProps<"/[lang]/about">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = t(lang);
  const c = CONTENT[lang];
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <Breadcrumb label={d.breadcrumb} items={[{ href: href(lang), label: d.nav.home }, { label: d.aboutTitle }]} />
      <h1 className="mt-6 text-3xl font-bold text-accent">{d.aboutTitle}</h1>
      <div className="prose-ur mt-6 space-y-5">
        <p>{c.intro}</p>
        <h2 className="text-xl font-bold">{c.methodTitle}</h2>
        <p>{c.method}</p>
        <div className="voice voice-source"><span className="voice-label">{d.quotation}</span><p>{c.quote}</p></div>
        <div className="voice voice-review"><span className="voice-label">{d.review}</span><p>{c.review}</p></div>
        <h2 className="text-xl font-bold">{c.adabTitle}</h2>
        <p>{c.adab}</p>
        <h2 className="text-xl font-bold">{c.textTitle}</h2>
        <p>{c.text}</p>
        <h2 className="text-xl font-bold">{c.translationTitle}</h2>
        <p>{c.translation}</p>
      </div>
    </div>
  );
}
