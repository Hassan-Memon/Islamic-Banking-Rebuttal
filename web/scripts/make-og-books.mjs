/**
 * Social-share images per book and language: public/og/<slug>-<lang>.png (1200×630).
 *
 *   IBR_API_URL=http://127.0.0.1:18010/api npm run og
 *   (CHROME_PATH=… to use an installed Chromium instead of Playwright's own)
 *
 * Drawn in a headless browser with the site's own fonts, because only a browser shapes Nastaliq
 * correctly. Text and geometry only, no images of living beings. Re-run after a title changes;
 * the images are committed, so the site build needs no browser.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const API = (process.env.IBR_API_URL ?? "http://127.0.0.1:18010/api").replace(/\/$/, "");
const OUT = join(WEB, "public", "og");

// The subset fonts the site ships (scripts/subset-fonts.py writes their hashed names here).
const fontsTs = readFileSync(join(WEB, "lib", "fonts.generated.ts"), "utf8");
// Embedded as data URLs: a page made with setContent may not load file:// fonts.
const fontPath = (name) => {
  const file = join(WEB, "public", fontsTs.match(new RegExp(`${name}\\b[^=]*= "([^"]+)"`))[1]);
  return `data:font/woff2;base64,${readFileSync(file).toString("base64")}`;
};
const TEXT_FONT = fontPath("URDU_TEXT_FONT");
const HEADING_FONT = fontPath("URDU_HEADING_FONT");

const LABEL = {
  review: { ur: "علمی جائزہ", en: "A scholarly review", ar: "دراسة علمية" },
  primer: { ur: "تعلیمی کتاب", en: "A concise course", ar: "كتاب تعليمي" },
  dossier: { ur: "معاملے کا تجزیہ", en: "A contract examined", ar: "تحليل عقد" },
};
const SITE = { ur: "«غیر سودی بینکاری» ایک منصفانہ علمی جائزہ", en: "“Non-Interest Banking”: A Fair Scholarly Review", ar: "«المصرفية غير الربوية»: دراسة علمية منصفة" };
const pick = (b, field, lang) => (lang === "ur" ? b[`${field}_ur`] : b[`${field}_${lang}`]) || b[`${field}_ur`];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function html(book, lang) {
  const rtl = lang !== "en";
  const author = book.author ? (lang === "ur" ? book.author.full_name_ur : lang === "en" ? book.author.display_en : book.author.display_ar) : "";
  const display = lang === "ur" ? "'JNN Heading', 'JNN Text'" : lang === "ar" ? "'Traditional Arabic', 'Segoe UI', serif" : "Georgia, serif";
  const body = lang === "ur" ? "'JNN Text'" : lang === "ar" ? "'Traditional Arabic', 'Segoe UI', serif" : "'Segoe UI', Arial, sans-serif";
  const star = "M28 0l8 20 20 8-20 8-8 20-8-20-20-8 20-8z";
  return `<!doctype html><html lang="${lang}" dir="${rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><style>
@font-face { font-family: "JNN Text"; src: url("${TEXT_FONT}"); }
@font-face { font-family: "JNN Heading"; src: url("${HEADING_FONT}"); }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; background: #fbf9f4; font-family: ${body}; color: #1d2622; position: relative; overflow: hidden; }
svg.bg { position: absolute; inset: 0; opacity: .09; color: #0f5f55; }
.card { position: absolute; inset: 48px; border: 3px solid #0f5f55; border-radius: 28px; background: linear-gradient(${rtl ? "225deg" : "135deg"}, #fbf9f4 55%, #dcefe9);
  padding: 56px 72px; display: flex; flex-direction: column; justify-content: center; gap: 18px; }
.label { align-self: flex-start; background: #0f5f55; color: #fbf9f4; border-radius: 999px; padding: ${lang === "ur" ? "0 24px 6px" : "6px 24px"}; font-size: 28px; }
h1 { font-family: ${display}; color: #0f5f55; font-size: ${lang === "ur" ? 92 : 72}px; line-height: ${lang === "ur" ? 1.6 : 1.15}; font-weight: ${lang === "ur" ? 400 : 700}; }
.sub { font-size: ${lang === "ur" ? 34 : 30}px; line-height: ${lang === "ur" ? 1.9 : 1.35}; color: #33403a; max-width: 940px; }
.foot { position: absolute; bottom: 92px; ${rtl ? "left" : "right"}: 112px; font-size: 26px; color: #0f5f55; }
</style></head><body>
<svg class="bg" width="100%" height="100%" aria-hidden="true"><defs><pattern id="g" width="56" height="56" patternUnits="userSpaceOnUse"><path d="${star}" fill="none" stroke="currentColor"/></pattern></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>
<div class="card">
  <span class="label">${esc(LABEL[book.reading_mode]?.[lang] ?? "")}</span>
  <h1>${esc(pick(book, "title", lang))}</h1>
  ${pick(book, "subtitle", lang) ? `<p class="sub">${esc(pick(book, "subtitle", lang))}</p>` : ""}
  ${author ? `<p class="sub">${esc(author)}</p>` : ""}
</div>
<p class="foot">${esc(SITE[lang])}</p>
</body></html>`;
}

const books = await (await fetch(`${API}/books`)).json();
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const book of books) {
  for (const lang of book.languages) {
    await page.setContent(html(book, lang), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const file = join(OUT, `${book.slug}-${lang}.png`);
    await page.screenshot({ path: file });
    console.log(`wrote ${file}`);
  }
}
await browser.close();
