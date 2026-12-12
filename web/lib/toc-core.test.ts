// Run with `npm run test:unit` (Node's own test runner; Node ≥22.18 strips the types).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chapterTree, countEntries, dossierTree, flatSlugs, fold, matchRange, numberedIssues, pickActive, scriptRuns,
  splitNumbered, withoutNumber, type TocSection,
} from "./toc-core.ts";

test("review book: the main مسائل are (۱), (۲) … in sequence; sub-points that restart are skipped", () => {
  const r = (slug: string, title: string) => ({ slug, title });
  const found = numberedIssues([
    r("a", "تمہید"),
    r("b", "(۱)  ’’یومیہ پیداوار‘‘"),
    r("c", "أقول"),
    r("d", "(۲) وزن (Weightage)"),
    r("e", "(۱) اصل مسئلہ"),          // restarts inside (۲): not a main مسئلہ
    r("f", "(۲) بعض مالکیہ کا قول"),  // repeats (۲): not the next one
    r("g", "(3) English digits"),
  ]);
  assert.deepEqual([...found], [["b", 1], ["d", 2], ["g", 3]]);
  assert.equal(withoutNumber("(۳) محدود ذمہ داری"), "محدود ذمہ داری");
  assert.equal(withoutNumber("تمہید"), "تمہید");
});

const sec = (slug: string, label: string, o: Partial<TocSection> = {}): TocSection =>
  ({ slug, label, kind: "issue", template: "", parent_slug: null, ...o });

test("an امر's printed number is read in all three languages", () => {
  assert.deepEqual(splitNumbered("خلافِ شرع امر نمبر ۱: سیکورٹی ڈپازٹ"), { n: 1, rest: "سیکورٹی ڈپازٹ" });
  assert.deepEqual(splitNumbered("خلافِ شرع امر نمبر۲: اجارہ"), { n: 2, rest: "اجارہ" });
  assert.deepEqual(splitNumbered("Contravention of the Shari'ah No. 5: Al-Safqah"), { n: 5, rest: "Al-Safqah" });
  assert.deepEqual(splitNumbered("المخالفة الشرعية رقم (٣): جهالة الأجرة"), { n: 3, rest: "جهالة الأجرة" });
  assert.equal(splitNumbered("قانونِ اجارہ"), null);
});

test("dossier: contracts group, امور numbered as printed, their sections as level 2", () => {
  const items = dossierTree([
    sec("s005", "ابتدائیہ", { kind: "chapter" }),
    sec("s006", "اجارہ بنوکیہ اور خلاف شرع امور", { kind: "chapter", template: "contract" }),
    sec("s007", "صورت", { template: "scenario", parent_slug: "s006" }),
    sec("s009", "خلافِ شرع امر نمبر ۱: الف", { kind: "chapter", template: "violation" }),
    sec("s010", "ب", { parent_slug: "s009" }),
    sec("s015", "مفسد شرائط", { kind: "chapter" }), // a root chapter, but read under امر ۱
    sec("s020", "خلافِ شرع امر نمبر ۲: ج", { kind: "chapter", template: "violation" }),
    sec("s021", "قانون", { template: "law", parent_slug: "s020" }),
    sec("s067", "مرابحہ اور خلاف شرع امور", { kind: "chapter", template: "contract" }),
    sec("s070", "خلافِ شرع امر نمبر ۱: د", { template: "violation", parent_slug: "s067" }),
  ]);
  assert.deepEqual(items.map((i) => [i.slug, i.group ?? false, i.extra ?? false, i.number]), [
    ["s005", false, true, undefined],
    ["s006", true, false, undefined],
    ["s007", false, true, undefined],
    ["s009", false, false, 1],
    ["s020", false, false, 2],
    ["s067", true, false, undefined],
    ["s070", false, false, 1],
  ]);
  assert.equal(items[3].label, "الف");
  assert.deepEqual(items[3].children.map((c) => c.slug), ["s010", "s015"]);
  assert.equal(items[4].children[0].tpl, "law");
  assert.equal(countEntries(items), 3);
  assert.deepEqual(flatSlugs(items).slice(0, 6), ["s005", "s006", "s007", "s009", "s010", "s015"]);
});

test("chapters: numbering restarts under a group; deeper sections join their chapter", () => {
  const items = chapterTree(
    [
      sec("a", "تمہید", { kind: "chapter" }),
      sec("b", "مرحلہ", { kind: "chapter" }),
      sec("b1", "پہلا", { parent_slug: "b" }),
      sec("b2", "دوسرا", { parent_slug: "b" }),
      sec("c", "باب", { kind: "chapter" }),
      sec("c1", "مسئلہ", { parent_slug: "c" }),
      sec("c1a", "ذیلی", { parent_slug: "c1" }),
      sec("z", "ضمیمہ", { kind: "appendix" }),
    ],
    new Set(["b"]),
  );
  assert.deepEqual(items.map((i) => [i.slug, i.number]), [
    ["a", 1], ["b", undefined], ["b1", 1], ["b2", 2], ["c", 3], ["z", undefined],
  ]);
  assert.deepEqual(items[4].children.map((c) => c.slug), ["c1", "c1a"]);
  assert.equal(countEntries(items), 4);
});

test("filter folds harakat, tatweel, letter forms, digits and case", () => {
  assert.equal(fold("  الكَاسانيّ  ").text, "الکاسانی");
  assert.equal(fold("أجرة").text, "اجرہ");
  assert.equal(fold("ABC ۱۲").text, "abc 12");
  assert.deepEqual(matchRange("نذر معلق بشرط يُرَادُ كَوْنُه", "یراد"), [14, 21]);
  // a match inside an Arabic-script word marks the whole word (letters stay joined)
  assert.deepEqual(matchRange("کتاب ’’غیر سودی بینکاری‘‘", "سود"), [11, 15]);
  assert.deepEqual(matchRange("Bank Ijarah", "ijar"), [5, 9]);
  assert.equal(matchRange("قانون", "اجارہ"), null);
  assert.equal(matchRange("قانون", "  "), null);
});

test("active entry: reading line, same-row cards, page bottom", () => {
  const t = [
    { slug: "a", top: -900 },
    { slug: "b", top: -200 },
    { slug: "c", top: 100 },
    { slug: "c2", top: 101 }, // beside c in a grid row
    { slug: "d", top: 700 },
  ];
  assert.equal(pickActive(t, 140), "c");
  assert.equal(pickActive(t, 50), "b");
  assert.equal(pickActive(t, -1000), "a"); // above everything: the first
  assert.equal(pickActive(t, 140, true, 800), "d");
  assert.equal(pickActive([], 140), null);
});

test("Arabic words inside an Urdu label are found; Urdu zer and hamza are not Arabic", () => {
  const runs = scriptRuns("’’نذر معلق بشرط يُرَادُ كَوْنُه‘‘");
  assert.deepEqual(runs, [
    { text: "’’نذر معلق بشرط ", ar: false },
    { text: "يُرَادُ كَوْنُه‘‘", ar: true },
  ]);
  assert.deepEqual(scriptRuns("خلافِ شرع اِجارۂ بنوکیہ"), [{ text: "خلافِ شرع اِجارۂ بنوکیہ", ar: false }]);
  assert.equal(scriptRuns("a  b").map((r) => r.text).join(""), "a  b");
});
