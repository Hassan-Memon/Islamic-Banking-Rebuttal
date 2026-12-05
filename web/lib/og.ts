import "server-only";
import { existsSync } from "node:fs";
import { join } from "node:path";

/** A book's share image for a language (made by `npm run og`), or the site's default. Build time only. */
export function ogImage(bookSlug: string, lang: string) {
  const own = `/og/${bookSlug}-${lang}.png`;
  return { url: existsSync(join(process.cwd(), "public", own)) ? own : "/og.png", width: 1200, height: 630 };
}
