import { expect, type Page, test } from "@playwright/test";

/**
 * The reading experience end to end, against the built static site. Section slugs (s077…) are the
 * current books' outline; if a book is re-structured, update them here.
 */
const PRIMER_UNIT = "/ur/books/chaar-masail/s077/"; // وجہ نمبر ۳, with four madhab sections and its حرمت box
const PRIMER_MEMBER = "/ur/books/chaar-masail/s079/"; // فقہِ مالکی of that وجہ
const DOSSIER_PART = "/ur/books/ijara-bunukiya/s021/"; // قانونِ اجارہ under امر ۲
const DOSSIER_START = "/ur/books/ijara-bunukiya/s010/";

function failOnErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

test("each language has its direction and no script errors", async ({ page }) => {
  const errors = failOnErrors(page);
  for (const [lang, dir] of [["ur", "rtl"], ["en", "ltr"], ["ar", "rtl"]] as const) {
    await page.goto(`/${lang}/`);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    await expect(page.locator("h1")).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("theme button cycles light → sepia → dark and is remembered", async ({ page }) => {
  await page.goto("/ur/");
  await page.evaluate(() => localStorage.setItem("theme", "light"));
  await page.reload();
  const button = page.getByRole("button", { name: /انداز$/ });
  for (const theme of ["sepia", "dark", "light"]) {
    await button.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  }
  await button.click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "sepia");
});

test("primer: a وجہ page shows the four schools and its حرمت box", async ({ page }) => {
  await page.goto(PRIMER_UNIT);
  await expect(page.locator(".madhab-card")).toHaveCount(4);
  await expect(page.locator(".hurmat-box")).toHaveCount(1);
});

test("primer: a member page points search engines to its وجہ page", async ({ page }) => {
  await page.goto(PRIMER_MEMBER);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/s077\/$/);
});

test("چار مسائل: the book page lists its parts, each read on its own page", async ({ page }) => {
  await page.goto("/ur/books/chaar-masail/");
  await expect(page.locator(".steps > li")).toHaveCount(5); // introduction + four مسائل
  await page.goto("/ur/books/chaar-masail/masala-3/");
  await expect(page.locator("h1")).toContainText("تکافل");
  // its فہرست is the part's own, and the way on is the next مسئلہ
  await expect(page.locator("[data-outline] a[data-slug]").first()).toBeVisible();
  await expect(page.locator('a[href="/ur/books/chaar-masail/masala-4/"]')).toContainText("ڈیجیٹل تصویر");
});

test("quotes name «غیر سودی بینکاری» only when their reference does", async ({ page }) => {
  await page.goto("/ur/books/ghair-soodi-bankari-munsifana-jaiza-2/s033/");
  await expect(page.locator('[data-origin="reviewed"] .voice-label').first()).toHaveText("اقتباس — «غیر سودی بینکاری»");
  await expect(page.locator('[data-origin="other"] .voice-label').first()).toHaveText("اقتباس");
});

test("dossier: the side index groups the امور and opens the one being read", async ({ page }) => {
  await page.goto(DOSSIER_PART);
  const toc = page.locator("#toc");
  await expect(toc.locator(".toc-group")).toHaveCount(2); // اجارہ بنوکیہ, مرابحہ بنوکیہ
  const current = toc.locator("a[aria-current]");
  await expect(current).toHaveAttribute("data-slug", "s021");
  await expect(toc.locator('a[data-slug="s020"] .toc-num')).toHaveText("۲"); // the امر's printed number
  await expect(toc.locator("li[data-open] > a")).toHaveAttribute("data-slug", "s020");
  await expect(current).toBeInViewport();
});

test("side index: the longest section's row is in view and a jump lands under the header", async ({ page }) => {
  await page.goto("/ur/books/ijara-bunukiya/s066/");
  await expect(page.locator("html")).toHaveClass(/toc-ready/);
  await expect(page.locator('#toc a[aria-current][data-slug="s066"]')).toBeInViewport();
  await page.mouse.wheel(0, 2500);
  await page.waitForTimeout(400);
  await page.locator('#toc a[data-slug="s066"]').click();
  await page.waitForTimeout(1500);
  const top = await page.evaluate(() => document.querySelector('[data-chunk][data-slug="s066"]')!.getBoundingClientRect().top);
  const header = await page.evaluate(() => document.querySelector("body > header")!.getBoundingClientRect().height);
  expect(Math.abs(top - (header + 16))).toBeLessThan(6);
});

test("side index: filter keeps numbers, marks the match, and says when nothing matches", async ({ page }) => {
  await page.goto("/ur/books/ghair-soodi-bankari-munsifana-jaiza-2/s048/");
  await expect(page.locator("html")).toHaveClass(/toc-ready/);
  const filter = page.locator("[data-toc-filter]");
  await filter.fill("سود");
  const rows = page.locator("#toc .toc-list > li:not([hidden]) > a");
  expect(await rows.count()).toBeGreaterThan(3);
  await expect(rows.first()).toBeInViewport();
  // A row also stays when only a section under it matches (a مسئلہ whose sub-heading has the word):
  // the mark is on the first row whose own title matches.
  const own = page.locator("#toc .toc-list > li:not([hidden]) > a:has(mark)").first();
  await expect(own.locator("mark")).toHaveCount(1);
  expect(await own.locator(".toc-num").innerText()).not.toBe("۱"); // original numbering kept
  await filter.fill("qqqq");
  await expect(page.locator("[data-toc-empty]")).toBeVisible();
  await page.locator("[data-toc-clear]").click();
  await expect(page.locator("#toc mark")).toHaveCount(0);
});

test("side index on a phone: a summary row and a sheet, not a list at the end", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto("/ur/books/ijara-bunukiya/s066/");
  await expect(page.locator("html")).toHaveClass(/toc-ready/);
  await expect(page.locator("#toc")).toBeHidden();
  const summary = page.locator("[data-toc-summary]");
  await expect(summary).toContainText("عقد سے قبل");
  await summary.click();
  await expect(page.locator('#toc[role="dialog"]')).toBeVisible();
  await expect(page.locator('#toc a[aria-current][data-slug="s066"]')).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(page.locator("#toc")).toBeHidden();
  await expect(summary).toBeFocused();
  // reading down hides the pill; scrolling up brings it back
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(150);
  }
  await expect(page.locator("[data-toc-pill]")).not.toHaveAttribute("data-show", "");
  await page.mouse.wheel(0, -300);
  await expect(page.locator("[data-toc-pill]")).toHaveAttribute("data-show", "");
  await page.close();
});

test("Urdu typed in Arabic letter forms is shown in Urdu forms", async ({ page }) => {
  await page.goto(PRIMER_UNIT);
  const h1 = await page.locator("h1").innerText();
  expect(h1).toContain("نہ ہونا");
  expect(h1).not.toMatch(/[هيك]/);
});

test("continuous reading loads the next sections and moves the address and the side index", async ({ page }) => {
  await page.goto(DOSSIER_START);
  await expect(page.locator("[data-pager]")).toBeHidden();
  for (let i = 0; i < 8; i++) {
    await page.mouse.wheel(0, 1500);
    await page.waitForTimeout(350);
  }
  expect(await page.locator("#continuation > section").count()).toBeGreaterThanOrEqual(3);
  await expect(page).not.toHaveURL(/\/s010\/$/);
  const slug = new URL(page.url()).pathname.split("/").at(-2);
  const current = page.locator("#toc a[aria-current]");
  await expect(current).toHaveCount(1);
  expect(await current.getAttribute("data-slug")).toBe(slug);
  await expect(current).toBeInViewport();
});

test("search groups results by book with filter chips", async ({ page }) => {
  await page.goto(`/ur/search/?q=${encodeURIComponent("سیکورٹی")}`);
  await expect(page.locator("main section .card").first()).toBeVisible({ timeout: 15_000 });
  expect(await page.locator("main section h2").count()).toBeGreaterThan(1);
  const chips = page.locator('[role="group"] button');
  await chips.nth(1).click();
  await expect(page.locator("main section h2")).toHaveCount(1);
  const leaked = await page.locator("main section .card").allInnerTexts();
  expect(leaked.join(" ")).not.toMatch(/violation|contract|ruling/); // metadata must not reach excerpts
});

test("index pages list issues and terms", async ({ page }) => {
  await page.goto("/ur/masail/");
  expect(await page.locator("main details").count()).toBeGreaterThan(5);
  await page.goto("/ur/istilahat/");
  expect(await page.locator("dl > div").count()).toBeGreaterThan(10);
});

test("figures: Bakr's share steps through, and the balance table is drawn from the book's rows", async ({ page }) => {
  await page.goto("/ur/books/chaar-masail/s120/");
  const fig = page.locator('[data-viz="profit-share"]');
  await expect(fig.locator('[data-step-n]:visible')).toHaveCount(1); // stepping starts at step 1
  await fig.getByRole("button", { name: "اگلا قدم" }).click();
  await expect(fig.locator('[data-step-n]:visible')).toHaveCount(2);
  await fig.getByRole("button", { name: "سب ایک ساتھ" }).click();
  await expect(fig.locator('[data-step-n]:visible')).toHaveCount(4);

  await page.goto("/ur/books/chaar-masail/s121/");
  const chart = page.locator('[data-viz="monthly-balance"]');
  await expect(chart.locator(".viz-day")).toHaveCount(31);
  await expect(chart.locator(".viz-summary tfoot")).toContainText("۵۸،۱۹۴");
  await expect(chart.locator(".viz-ok")).toHaveCount(1); // the computed total matches the book's printed total
  // Hover again until the page's scripts are listening (a hover before hydration shows nothing).
  await expect(async () => {
    await chart.locator(".viz-day").nth(18).hover();
    await chart.locator(".viz-day").nth(19).hover();
    await expect(chart.locator(".viz-tip")).toHaveText("۲۰/جنوری: ۳،۰۰۰", { timeout: 1000 });
  }).toPass();
});

test("questions: each answer quotes the author word for word, from the page it links to", async ({ page }) => {
  await page.goto("/ur/sawalat/");
  const cards = page.locator("main article");
  expect(await cards.count()).toBeGreaterThanOrEqual(6);
  const squash = (s: string) => s.replace(/\s+/g, " ").trim();
  for (const card of await cards.all()) {
    const quote = card.locator("blockquote p");
    if (!(await quote.count())) continue;
    const first = squash(await quote.first().innerText());
    const target = await card.getByRole("link").first().getAttribute("href");
    const book = await page.context().newPage();
    await book.goto(target!);
    expect(squash(await book.locator("main").innerText())).toContain(first);
    await book.close();
  }
  await page.goto("/ur/");
  await expect(page.locator("section[aria-labelledby=home-questions] article")).toHaveCount(6);
});

test("figures from the author's lists: the twelve وجوہ open their chapters; the contract steps show in every language", async ({ page }) => {
  await page.goto("/ur/books/ghair-soodi-bankari-munsifana-jaiza-2/s032/");
  const map = page.locator('figure[data-viz="reasons-map"]');
  await expect(map.locator("ol > li")).toHaveCount(12);
  await expect(map.locator("a.viz-tile-title")).toHaveCount(12);
  await map.locator("a.viz-tile-title").first().click();
  await expect(page.locator("h1")).toContainText("یومیہ پیداوار");
  for (const l of ["ur", "en", "ar"]) {
    await page.goto(`/${l}/books/ijara-bunukiya/s068/`);
    expect(await page.locator('figure[data-viz="steps"] ol > li').count()).toBeGreaterThanOrEqual(6);
  }
});

test("sharing: /ur/m/5/ opens «(۵)», and Share copies the heading, book, page and that short link", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(baseURL!).origin });
  // No share sheet on a desktop browser: the button copies instead.
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "share", { value: undefined, configurable: true }));
  await page.goto("/ur/m/5/");
  await expect(page).toHaveURL(/\/books\/ghair-soodi-bankari-munsifana-jaiza-2\/s\d+\/$/);
  await expect(page.locator("h1")).toContainText("(۵)");
  await page.getByRole("button", { name: "شیئر کریں" }).click();
  await expect(page.getByRole("button", { name: "لنک نقل ہو گیا" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("(۵)");
  expect(copied).toContain("صفحہ");
  expect(copied).toMatch(/\/ur\/m\/5\/$/);
});

test("study aids: a glossary term opens the author's definition; long Arabic quotes can be cut short", async ({ page }) => {
  await page.goto("/ur/books/ijara-bunukiya/s010/");
  const term = page.locator("button.gloss-term", { hasText: "رہن" });
  await term.click();
  const pop = page.locator(".gloss-pop:popover-open");
  await expect(pop).toContainText("کسی شے کو روک کر رکھنا");
  await expect(pop.getByRole("link")).toHaveAttribute("href", /\/ur\/istilahat\/#s\d+/);
  await page.keyboard.press("Escape");
  await expect(pop).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ur/books/ghair-soodi-bankari-munsifana-jaiza-2/s050/");
  const quote = page.locator("[data-arabic-long]").first();
  const full = (await quote.boundingBox())!.height;
  await page.getByRole("group", { name: "عربی عبارات" }).getByRole("button", { name: "مختصر" }).click();
  expect((await quote.boundingBox())!.height).toBeLessThan(full);
  await page.getByRole("group", { name: "عربی عبارات" }).getByRole("button", { name: "مکمل" }).click();
});

test("services page: reached from the footer, in each language, with a contact link", async ({ page }) => {
  for (const lang of ["ur", "en", "ar"]) {
    await page.goto(`/${lang}/about/`);
    await page.locator(`footer a[href="/${lang}/services/"]`).click();
    await expect(page).toHaveURL(new RegExp(`/${lang}/services/$`));
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("main").getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", /linkedin\.com\/in\//);
  }
});
