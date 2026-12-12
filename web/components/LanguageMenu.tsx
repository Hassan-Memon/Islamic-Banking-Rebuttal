import Link from "next/link";
import { href, LANGS, META, type Lang } from "@/lib/i18n";

/**
 * Links to the home page of each language. A reader page also shows exact links to the same
 * section in the other languages (when it exists) — see AlternateLinks.
 */
export function LanguageMenu({ lang }: { lang: Lang }) {
  return (
    <ul className="flex items-center gap-1 text-sm" aria-label="Language / زبان / اللغة">
      {LANGS.map((l) => (
        <li key={l}>
          <Link
            href={href(l)}
            lang={l}
            hrefLang={l}
            aria-current={l === lang ? "true" : undefined}
            className={`inline-block rounded-md px-2 leading-8 ${l === lang ? "bg-accent-soft font-bold text-accent" : "text-ink-soft hover:text-accent"} ${l === "en" ? "font-latin" : ""}`}
          >
            {META[l].name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** "Also in: English · العربية" for a page that exists in other languages. */
export function AlternateLinks({ label, links }: { label: string; links: { lang: Lang; href: string }[] }) {
  if (!links.length) return null;
  return (
    <p className="text-sm text-muted">
      {label}{" "}
      {links.map((l, i) => (
        <span key={l.lang}>
          {i > 0 && " · "}
          <Link href={l.href} lang={l.lang} hrefLang={l.lang} className={`text-accent hover:underline ${l.lang === "en" ? "font-latin" : ""}`}>
            {META[l.lang].name}
          </Link>
        </span>
      ))}
    </p>
  );
}
