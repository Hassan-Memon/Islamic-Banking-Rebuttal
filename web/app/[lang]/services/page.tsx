import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { href, isLang, LANGS, t, type Lang } from "@/lib/i18n";
import { abs, openGraph, websiteId } from "@/lib/seo";
import { MAINTAINER, SERVICES } from "@/lib/services";

const PATH = "/services/";

export async function generateMetadata({ params }: PageProps<"/[lang]/services">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const c = SERVICES[lang];
  return {
    // Not the layout's «%s | site»: the site name starts with the author's name, and these are not his services.
    title: { absolute: `${c.title} | ${c.name}` },
    description: c.description,
    openGraph: openGraph(lang, PATH, { type: "profile", title: c.title, description: c.description, images: [{ url: "/og.png", width: 1200, height: 630, alt: t(lang).siteName }] }),
    alternates: { canonical: href(lang, PATH), languages: Object.fromEntries(LANGS.map((l) => [l, href(l, PATH)])) },
  };
}

/** The maintainer's own work and how to reach him: kept apart from the books and their author. */
export default async function ServicesPage({ params }: PageProps<"/[lang]/services">) {
  const { lang: raw } = await params;
  if (!isLang(raw)) notFound();
  const lang: Lang = raw;
  const d = t(lang);
  const c = SERVICES[lang];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: abs(href(lang, PATH)),
    name: c.title,
    inLanguage: lang,
    isPartOf: { "@id": websiteId() },
    mainEntity: {
      "@type": "Person",
      "@id": abs("/#maintainer"),
      name: c.name,
      alternateName: LANGS.map((l) => SERVICES[l].name).filter((n, i, all) => n !== c.name && all.indexOf(n) === i),
      description: c.description,
      sameAs: [MAINTAINER.github, MAINTAINER.linkedin],
      knowsLanguage: ["ur", "ar", "en"],
    },
  };
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Breadcrumb label={d.breadcrumb} items={[{ href: href(lang), label: d.nav.home }, { label: c.nav }]} />
      <h1 className="mt-6 text-3xl font-bold text-accent">{c.title}</h1>
      <div className="prose-ur mt-6 space-y-5">
        <p>{c.intro}</p>

        <h2 className="text-xl font-bold">{c.offerTitle}</h2>
        {c.offers.map((o) => (
          <div key={o.title}>
            <h3 className="font-bold">{o.title}</h3>
            <p>{o.text}</p>
          </div>
        ))}

        <h2 className="text-xl font-bold">{c.backgroundTitle}</h2>
        <p>{c.background}</p>

        <h2 className="text-xl font-bold">{c.workTitle}</h2>
        <ul className="space-y-4">
          {c.work.map((w) => (
            <li key={w.url}>
              <a href={w.url} className="font-bold text-accent underline underline-offset-4"><bdi>{w.name}</bdi></a>
              <p>{w.text}</p>
            </li>
          ))}
        </ul>

        <h2 className="text-xl font-bold">{c.contactTitle}</h2>
        <p>{c.contact}</p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          <li><a href={MAINTAINER.linkedin} className="text-accent underline underline-offset-4">LinkedIn</a></li>
          <li><a href={MAINTAINER.github} className="text-accent underline underline-offset-4">GitHub</a></li>
        </ul>

        <p className="border-t border-rule pt-4 text-ink-soft">{c.note}</p>
      </div>
    </div>
  );
}
