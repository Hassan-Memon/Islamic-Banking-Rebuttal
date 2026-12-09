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
  const button = page.getByRole("button", { name: /theme/ });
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

test("dossier: every part of an امر shows the امور strip", async ({ page }) => {
  await page.goto(DOSSIER_PART);
  await expect(page.locator(".strip a")).toHaveCount(5);
  await expect(page.locator('.strip a[aria-current="true"]')).toHaveText("۲");
});

test("Urdu typed in Arabic letter forms is shown in Urdu forms", async ({ page }) => {
  await page.goto(PRIMER_UNIT);
  const h1 = await page.locator("h1").innerText();
  expect(h1).toContain("نہ ہونا");
  expect(h1).not.toMatch(/[هيك]/);
});

test("continuous reading loads the next sections and moves the address and فہرست", async ({ page }) => {
  await page.goto(DOSSIER_START);
  await expect(page.locator("[data-pager]")).toBeHidden();
  for (let i = 0; i < 8; i++) {
    await page.mouse.wheel(0, 1500);
    await page.waitForTimeout(350);
  }
  expect(await page.locator("#continuation > section").count()).toBeGreaterThanOrEqual(3);
  await expect(page).not.toHaveURL(/\/s010\/$/);
  const slug = new URL(page.url()).pathname.split("/").at(-2);
  const current = page.locator("[data-outline] a[aria-current]");
  await expect(current).toHaveCount(1);
  expect([slug, await page.locator(`#continuation [data-slug="${slug}"]`).getAttribute("data-parent")])
    .toContain(await current.getAttribute("data-slug"));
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
  await chart.locator(".viz-day").nth(19).hover();
  await expect(chart.locator(".viz-tip")).toHaveText("۲۰/جنوری: ۳،۰۰۰");
});
