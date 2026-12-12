import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { QuestionCard } from "@/components/QuestionCard";
import { sectionTitle } from "@/lib/api";
import { href, isLang, LANGS, t } from "@/lib/i18n";
import { m } from "@/lib/i18n-modes";
import { resolveQuestions } from "@/lib/questions";
import { SITE } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/sawalat">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const dm = m(lang);
  return {
    title: dm.qTitle,
    description: dm.qIntro,
    alternates: { canonical: href(lang, "/sawalat/"), languages: Object.fromEntries(LANGS.map((l) => [l, href(l, "/sawalat/")])) },
  };
}

/** «کیا یہ جائز ہے؟»: everyday questions, each answered by the author's heading and words (lib/questions.ts). */
export default async function QuestionsPage({ params }: PageProps<"/[lang]/sawalat">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = t(lang);
  const dm = m(lang);
  const items = await resolveQuestions(lang);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    name: dm.qTitle,
    url: `${SITE.url}${href(lang, "/sawalat/")}`,
    mainEntity: items.map((x) => ({
      "@type": "Question",
      name: x.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: [sectionTitle(x.answer.section, lang), ...x.quote].join(" "),
        url: `${SITE.url}${href(lang, `/books/${x.answer.book.slug}/${x.answer.section.slug}/`)}`,
      },
    })),
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Breadcrumb label={d.breadcrumb} items={[{ href: href(lang), label: d.nav.home }, { label: dm.qTitle }]} />
      <h1 className="mt-6 text-3xl font-bold text-accent">{dm.qTitle}</h1>
      <p className="mt-2 max-w-3xl text-ink-soft">{dm.qIntro}</p>
      <nav aria-label={dm.qAll} className="strip mt-6">
        {items.map((x) => <a key={x.key} href={`#${x.key}`}>{x.q}</a>)}
      </nav>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {items.map((x) => <QuestionCard key={x.key} item={x} lang={lang} level={2} />)}
      </div>
    </div>
  );
}
