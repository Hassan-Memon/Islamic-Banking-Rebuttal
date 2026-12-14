// Run with `npm run test:unit` (Node's own test runner; Node ≥22.18 strips the types).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Block } from "./api.ts";
import { itemNumber, withFigures } from "./figures.ts";

let id = 0;
const block = (text_ur: string) => ({ block: { id: ++id, role: "review", text_ur, translations: [] } as unknown as Block });
const shape = (items: ReturnType<typeof withFigures>) =>
  items.map((x) => (x.kind === "figure" ? `${x.figure}:${x.folded.length}` : "block"));

test("a numbered list after its intro becomes one figure; the intro and what follows stay text", () => {
  const laid = [
    block("درج ذیل امور کی پابندی کے ساتھ مرابحہ بنوکیہ وجود میں آتا ہے :"),
    block("(۱) کل لاگت کی تعیین کر دی جاتی ہے"),
    block("(۲) اس پر مثلاً ۳۰ لاکھ نفع ہمیں دینا ہوگا۔"),
    block("(۳) تیسرا قدم"),
    block("(۵) a gap in the numbering ends the list"),
  ];
  assert.deepEqual(shape(withFigures("ijara-bunukiya", laid, "en")), ["block", "steps:3", "block"]);
});

test("the number figures stay Urdu-only; another book's intro draws nothing", () => {
  const laid = [block("درج ذیل امور کی پابندی کے ساتھ"), block("(۱) a"), block("(۲) b")];
  assert.deepEqual(shape(withFigures("chaar-masail", laid, "ur")), ["block", "block", "block"]);
  const table = [block("| تاریخ | بیلنس |\n|---|---|\n| ۱/جنوری | ۱۰۰ |")];
  assert.deepEqual(shape(withFigures("chaar-masail", table, "en")), ["block"]);
  assert.deepEqual(shape(withFigures("chaar-masail", table, "ur")), ["monthly-balance:1"]);
});

test("itemNumber reads «(۱۲)» and ignores unnumbered text", () => {
  assert.equal(itemNumber(block("(۱۲) آخری وجہ").block), 12);
  assert.equal(itemNumber(block("**(3)** bold").block), 3);
  assert.equal(itemNumber(block("نمبر ۳").block), null);
});
