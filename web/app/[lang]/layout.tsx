import type { Metadata, Viewport } from "next";
import { Amiri, Inter } from "next/font/google";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LanguageMenu } from "@/components/LanguageMenu";
import { ReaderControls } from "@/components/ReaderControls";
import { href, isLang, LANGS, META, t, type Lang } from "@/lib/i18n";
import { m } from "@/lib/i18n-modes";
import { URDU_TEXT_FONT } from "@/lib/fonts.generated";
import { SERVICES } from "@/lib/services";
import { SITE } from "@/lib/site";
import "../globals.css";

// Not preloaded: most pages open on Urdu text, and Arabic عبارات load it when they appear.
const amiri = Amiri({ variable: "--font-amiri", subsets: ["arabic"], weight: ["400", "700"], preload: false });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const d = t(lang);
  return {
    metadataBase: new URL(SITE.url),
    title: { default: d.siteName, template: `%s | ${d.siteName}` },
    description: d.tagline,
    openGraph: {
      siteName: d.siteName, locale: META[lang].ogLocale, type: "website",
      images: [{ url: "/og.png", width: 1200, height: 630, alt: d.siteName }],
    },
    twitter: { card: "summary_large_image" },
    alternates: { languages: Object.fromEntries(LANGS.map((l) => [l, href(l)])) },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf9f4" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1513" },
  ],
};

// Applies the saved theme/size/translation choice before first paint (no flash). Static, no user input.
const PREFS_SCRIPT = `try{var d=document.documentElement,t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");d.dataset.theme=t;var s=localStorage.getItem("size");if(s)d.dataset.size=s;var tr=localStorage.getItem("translation");if(tr==="on")tr="en";if(tr)d.dataset.translation=tr;var o=localStorage.getItem("original");if(o)d.dataset.original=o;var a=localStorage.getItem("arabic");if(a)d.dataset.arabic=a}catch(e){}`;

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang: raw } = await params;
  if (!isLang(raw)) notFound();
  const lang: Lang = raw;
  const d = t(lang);
  const nav = [
    { href: href(lang), label: d.nav.home },
    { href: href(lang, "/sawalat/"), label: m(lang).qNav },
    { href: href(lang, "/books/"), label: d.nav.books },
    { href: href(lang, "/masail/"), label: m(lang).masailTitle },
    { href: href(lang, "/istilahat/"), label: m(lang).termsTitle },
    { href: href(lang, "/search/"), label: d.nav.search },
    { href: href(lang, "/about/"), label: d.nav.about },
  ];

  return (
    <html lang={lang} dir={META[lang].dir} className={`${amiri.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
        {/* Urdu pages: start the (subset, ~0.8 MB, cached for a year) Nastaliq download before the CSS asks for it.
            Text shows at once in a fallback font and switches when it arrives (font-display: swap). */}
        {lang === "ur" && <link rel="preload" href={URDU_TEXT_FONT} as="font" type="font/woff2" crossOrigin="anonymous" />}
        {SITE.analyticsSrc && (
          <script defer src={SITE.analyticsSrc} data-domain={SITE.analyticsId || undefined} data-website-id={SITE.analyticsId || undefined} />
        )}
      </head>
      <body className="min-h-screen flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:start-2 bg-accent text-paper px-3 rounded">
          {d.skip}
        </a>
        <header className="sticky top-0 z-30 border-b border-rule bg-paper/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-2">
            {/* The name may take two lines rather than push the controls off the screen (the English name is long). */}
            <Link href={href(lang)} aria-label={d.siteName} className="flex min-w-0 items-center gap-2 text-lg font-bold leading-snug text-accent">
              <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
                <path d="M16 2l3.5 6.5L26 6l-2.5 6.5L30 16l-6.5 3.5L26 26l-6.5-2.5L16 30l-3.5-6.5L6 26l2.5-6.5L2 16l6.5-3.5L6 6l6.5 2.5z" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <circle cx="16" cy="16" r="4.5" fill="currentColor" />
              </svg>
              <span className="hidden min-w-0 sm:line-clamp-2">{d.siteName}</span>
            </Link>
            {/* From xl up only: below it the seven links share the row badly with the name and the controls. */}
            <nav aria-label={d.navLabel} className="hidden shrink-0 xl:block">
              <ul className="flex gap-4 whitespace-nowrap text-ink-soft xl:gap-5">
                {nav.map((n) => (
                  <li key={n.href}><Link href={n.href} className="hover:text-accent">{n.label}</Link></li>
                ))}
              </ul>
            </nav>
            <div className="ms-auto flex shrink-0 items-center gap-3">
              <LanguageMenu lang={lang} />
              <ReaderControls searchHref={href(lang, "/search/")} labels={d.controls} />
            </div>
          </div>
          {/* Wraps rather than scrolls: a scrolled strip hid its last links on English phones. */}
          <nav aria-label={d.navLabel} className="xl:hidden border-t border-rule">
            <ul className="flex flex-wrap justify-center gap-x-1 whitespace-nowrap text-sm text-ink-soft">
              {nav.map((n) => (
                <li key={n.href}><Link href={n.href} className="block px-2 py-1 hover:text-accent">{n.label}</Link></li>
              ))}
            </ul>
          </nav>
        </header>

        <main id="main" className="flex-1">{children}</main>

        <footer className="mt-16 border-t border-rule bg-paper-2">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3 text-sm text-ink-soft">
            <div>
              <p className="font-bold text-ink">{d.siteName}</p>
              <p className="mt-2">{d.tagline}</p>
            </div>
            <div>
              <p className="font-bold text-ink">{d.footerPages}</p>
              <ul className="mt-2 space-y-1">
                {nav.map((n) => <li key={n.href}><Link href={n.href} className="hover:text-accent">{n.label}</Link></li>)}
                <li><Link href={href(lang, "/services/")} className="hover:text-accent">{SERVICES[lang].nav}</Link></li>
              </ul>
            </div>
            <div>
              <p className="font-bold text-ink">{d.footerAdabTitle}</p>
              <p className="mt-2">{d.footerAdab}</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
