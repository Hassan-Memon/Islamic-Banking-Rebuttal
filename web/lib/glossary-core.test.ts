// Run with `npm run test:unit` (Node's own test runner; Node ≥22.18 strips the types).
import assert from "node:assert/strict";
import { test } from "node:test";
import { termPattern } from "./glossary-core.ts";

const finds = (term: string, text: string) => new RegExp(termPattern(term), "u").exec(text)?.[0] ?? null;

test("a term is found as a whole word, with or without its zer, and before an izafat", () => {
  assert.equal(finds("اجارہ", "بینک کا اجارہ ناجائز ہے"), "اجارہ");
  assert.equal(finds("اجارہ", "اجارۂ بنوکیہ میں"), "اجارۂ");
  assert.equal(finds("بیعِ صرف", "یہ بیع صرف ہے"), "بیع صرف");
  assert.equal(finds("بیع مرابحہ", "بیعِ مرابحہ کی صورت"), "بیعِ مرابحہ");
  assert.equal(finds("رہن", "رہنما"), null); // inside a longer word
  assert.equal(finds("بیع", "مبیع"), null);
});
