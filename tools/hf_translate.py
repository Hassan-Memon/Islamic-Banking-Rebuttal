"""Translate Urdu page files into English and Arabic with a Hugging Face model (Inference Providers).

    python tools/hf_translate.py ghair-soodi-bankari-munsifana-jaiza-2            # all missing/failing pages, en + ar
    python tools/hf_translate.py SLUG --pages 100-150 --lang en
    python tools/hf_translate.py SLUG --model Qwen/Qwen3.5-397B-A17B
    python tools/hf_translate.py SLUG --test 62                                    # one page to stdout, nothing written

Any OpenAI-compatible service works: set LLM_API_URL (…/v1/chat/completions), LLM_API_KEY and --model.
Examples: Hugging Face router (default, needs credits), OpenRouter, Google Gemini's OpenAI endpoint
(https://generativelanguage.googleapis.com/v1beta/openai/chat/completions), or a local Ollama
(http://localhost:11434/v1/chat/completions, LLM_API_KEY=ollama).

Resumable: a page whose file exists and passes tools/check_translations.py is skipped, so run it again
after an interruption or when the monthly credit resets. Every written page is checked; a page that
fails twice is left unwritten and listed at the end.

The token is read from HF_TOKEN or the `hf auth login` token file. NOTE: this sends book text to the
model provider chosen by the Hugging Face router — the owner decided this on 2026-12-11.
Output is an AI draft: the site shows the "AI translation, not yet reviewed" notice for it.
"""

from __future__ import annotations

import argparse
import datetime
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_translations as ct  # noqa: E402

ROOT = ct.ROOT
BOOKS = ROOT / "books"
API = os.environ.get("LLM_API_URL", "https://router.huggingface.co/v1/chat/completions")
DEFAULT_MODEL = "deepseek-ai/DeepSeek-V4-Pro"
PAUSE = float(os.environ.get("LLM_PAUSE", "4"))  # seconds between requests, keeps under per-minute limits

RULES = """You translate pages of a scholarly Urdu book on Islamic banking (fiqh) into {LANG}.
The book is a respectful scholarly review; accuracy comes before elegance. A dropped "not", a changed
number or a softened ruling is a serious error.

Input: a JSON list of the page's paragraphs in Urdu (Markdown). Output: ONLY a JSON list of strings,
the same length, paragraph i = translation of paragraph i. No commentary, no code fences.

Structure rules (a script checks them):
- Keep each paragraph's Markdown type: a heading "## x" stays "## …" at the same level; a quotation
  whose lines start with ">" keeps ">" at the start of every line; a table stays a table with the same
  rows/columns; "---" stays "---".
- <ar>…</ar> marks Arabic evidence (Qur'an, hadith, fiqh texts). Copy every <ar>…</ar> span exactly as
  it is, in the same place and number.{GLOSS}
- ۞ marks, [?] marks and «» around titles are kept. Footnote markers like [^1] are kept.
- A page may start or end in the middle of a sentence: translate the fragment as a fragment, so that it
  joins the neighbouring page (context given below). Do not add "…" or "(continued)".

Translation rules:
- Translate every sentence; add nothing, omit nothing, keep every negation, number and reference.
- Honorifics exactly as printed (e.g. «مدظلہ» = "(may his shadow be prolonged)" / «مد ظله»,
  «رحمہ اللہ» = "(may Allah have mercy on him)" / «رحمه الله»). Names as printed, nothing added.
- Amounts in lakh/crore are converted: 10 lakh = 1,000,000 (Arabic: مليون). Fractions written
  right-to-left: «۶/۱» means 1/6.
- «غیر سودی بینکاری» is the book under review: *Non-Interest Banking* / «المصرفية غير الربوية»;
  where the page names Mufti Muhammad Taqi Usmani as its author add "(Darul Uloom Karachi)" /
  «(دار العلوم كراتشي)», for the Jamia al-Rashid book "(Jamia al-Rashid)" / «(جامعة الرشيد)».
- Use the term list below; one rendering per term everywhere.{STYLE}
"""

GLOSS_EN = """
- In English, after each <ar>…</ar> span that is a quotation, add its meaning in English inside
  <gloss>(…)</gloss> right after the span. Do not put Arabic or Urdu letters anywhere else."""
GLOSS_AR = """
- In Arabic, the <ar> spans stay as they are; write the rest in clear classical fusha (فصحى), not Urdu
  calques. Use Arabic-Indic digits (١٢٣) in running text and Arabic letter forms (ك ه ة ي), never the
  Urdu-only letters ٹ ڈ ڑ ں ے گ پ چ ژ ی ک ہ ھ."""
STYLE_EN = """
- English: British spelling. Fiqh technical terms are written transliterated first with the meaning in
  brackets, at every occurrence: "ijarah (lease)", "mudarabah (profit-sharing partnership)",
  "riba (interest)" for سود, "haram (unlawful)". Ordinary words stay plain English. بندہ (the author
  of himself) = "this humble servant"."""
STYLE_AR = """
- Arabic: classical fiqh terminology (الإجارة، المضاربة، الربا، رب المال، المضارب). بندہ = «العبد الضعيف».
  Quotation marks « »."""


def token() -> str:
    t = os.environ.get("LLM_API_KEY") or os.environ.get("HF_TOKEN")
    if t:
        return t.strip()
    f = Path.home() / ".cache" / "huggingface" / "token"
    if f.exists():
        return f.read_text().strip()
    sys.exit("No Hugging Face token: run `hf auth login` or set HF_TOKEN.")


def term_tables(slug: str) -> list[Path]:
    files = [BOOKS / "termbase-common.md", BOOKS / slug / "translation" / "termbase.md",
             *sorted((BOOKS / slug / "translation" / "parts").glob("terms-part-*.md"))]
    if slug != "chaar-masail":
        files.append(BOOKS / "chaar-masail" / "translation" / "termbase.md")
    return [f for f in files if f.exists()]


def load_terms(slug: str) -> list[tuple[str, str]]:
    """(urdu key, whole table row) from every term table."""
    rows = []
    for f in term_tables(slug):
        for line in f.read_text(encoding="utf-8").splitlines():
            if not line.startswith("|") or set(line) <= set("|-: "):
                continue
            cells = [c.strip() for c in line.strip("|").split("|")]
            key = re.sub(r"[*`«»()]", "", cells[0]).strip() if cells else ""
            if key and ct.ARABIC_SCRIPT.search(key) and len(key) > 1:
                rows.append((key, line.strip()))
    return rows


def page_terms(rows, text: str, limit: int = 120) -> str:
    seen, out = set(), []
    for key, row in sorted(rows, key=lambda r: -len(r[0])):
        if key in text and key not in seen:
            seen.add(key)
            out.append(row)
        if len(out) >= limit:
            break
    return "\n".join(out)


def call(model: str, system: str, user: str, tok: str) -> str:
    body = json.dumps({"model": model, "temperature": 0.2, "max_tokens": 12000,
                       "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}).encode()
    for attempt in range(8):
        req = urllib.request.Request(API, data=body, headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                return json.load(r)["choices"][0]["message"]["content"]
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="replace")[:300]
            if e.code == 402:
                sys.exit(f"\nOut of Hugging Face credits (402): {msg}\nRun again when the credit resets; done pages are kept.")
            if e.code in (429, 500, 502, 503, 504):
                ra = e.headers.get("Retry-After") if e.headers else None
                wait = int(ra) if ra and ra.isdigit() else min(300, 30 * 2 ** attempt)
                print(f"    HTTP {e.code}, retrying in {wait}s", flush=True)
                time.sleep(wait)
                continue
            sys.exit(f"HTTP {e.code}: {msg}")
        except (urllib.error.URLError, TimeoutError) as e:
            print(f"    network error {e}, retrying", flush=True)
            time.sleep(20)
    raise RuntimeError("the service kept refusing (busy or rate limit)")


def parse_list(raw: str, n: int) -> list[str]:
    raw = re.sub(r"<think>.*?</think>", "", raw, flags=re.S).strip()
    raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw).strip()
    start, end = raw.find("["), raw.rfind("]")
    data = json.loads(raw[start:end + 1])
    if not isinstance(data, list) or len(data) != n:
        raise ValueError(f"got {len(data) if isinstance(data, list) else type(data)} paragraphs, expected {n}")
    return [str(x).strip() for x in data]


def repair(src: str, out: str) -> str:
    """Put the source's <ar> spans back verbatim and restore the paragraph's Markdown type."""
    s_spans = ct.AR_RE.findall(src)
    it = iter(s_spans)
    if len(ct.AR_RE.findall(out)) == len(s_spans):
        out = ct.AR_RE.sub(lambda m: f"<ar>{next(it)}</ar>", out)
    k = ct.kind(src)
    body = re.sub(r"^#{1,3}\s+", "", out.strip())
    if k.startswith("h"):
        out = "#" * int(k[1]) + " " + body
    elif k == "quote":
        out = "\n".join(ln if ln.startswith(">") else "> " + ln for ln in out.splitlines())
    elif k == "text" and out.lstrip().startswith(("#", ">")):
        out = re.sub(r"^(#{1,3}\s+|>\s?)", "", out.lstrip())
    return out


def neighbour_context(folder: Path, n: int, lang: str) -> str:
    parts = []
    prev = folder / lang / f"p-{n - 1:03d}.md"
    if prev.exists():
        last = ct.paragraphs(prev.read_text(encoding="utf-8"))[-1:]
        if last:
            parts.append(f"End of the previous page, already translated (your page continues it):\n{last[0]}")
    nxt = folder / f"p-{n + 1:03d}.md"
    if nxt.exists():
        first = ct.paragraphs(nxt.read_text(encoding="utf-8"))[:1]
        if first:
            parts.append(f"Start of the next page, Urdu (your last sentence may run into it):\n{first[0]}")
    return "\n\n".join(parts)


def translate_page(slug: str, n: int, lang: str, model: str, tok: str, rows, test=False) -> list[str]:
    folder = BOOKS / slug / "pages"
    src = folder / f"p-{n:03d}.md"
    text = src.read_text(encoding="utf-8")
    paras = ct.paragraphs(text)
    system = RULES.format(LANG="English" if lang == "en" else "Arabic",
                          GLOSS=GLOSS_EN if lang == "en" else GLOSS_AR,
                          STYLE=STYLE_EN if lang == "en" else STYLE_AR)
    terms = page_terms(rows, text)
    user = (f"Term list (Urdu | English | Arabic | note …):\n{terms}\n\n" if terms else "") + \
           (neighbour_context(folder, n, lang) + "\n\n") + \
           f"Translate these {len(paras)} paragraphs into {'English' if lang == 'en' else 'Arabic'}:\n" + \
           json.dumps(paras, ensure_ascii=False, indent=0)
    printed = text.lstrip().splitlines()[0] if text.lstrip().startswith("<!--") else "<!-- printed page: -->"
    header = f"{printed}\n<!-- lang: {lang}; source: p-{n:03d}.md; source-sha: {ct.source_sha(src)}; " \
             f"translated: {datetime.date.today()}; model: {model} -->\n\n"
    errors: list[str] = []
    for attempt in range(2):
        u = user if not errors else user + "\n\nYour previous answer failed these checks, fix them:\n" + "\n".join(errors)
        try:
            out = parse_list(call(model, system, u, tok), len(paras))
        except RuntimeError as e:
            return [f"no answer: {e}"]
        except (ValueError, json.JSONDecodeError) as e:
            errors = [f"answer format: {e}"]
            continue
        out = [repair(s, t) for s, t in zip(paras, out)]
        page = header + "\n\n".join(out) + "\n"
        if test:
            print(page)
            return []
        dest = folder / lang / f"p-{n:03d}.md"
        dest.parent.mkdir(exist_ok=True)
        old = dest.read_text(encoding="utf-8") if dest.exists() else None
        dest.write_text(page, encoding="utf-8")
        errors = ct.check_page(src, dest, lang)
        if not errors:
            return []
        if old is not None:
            dest.write_text(old, encoding="utf-8")
        else:
            dest.unlink()
    return errors


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--pages", help="range, e.g. 73-150 (default: the whole book)")
    ap.add_argument("--lang", choices=["en", "ar"], action="append", help="default: both")
    ap.add_argument("--model", default=os.environ.get("HF_MODEL", DEFAULT_MODEL))
    ap.add_argument("--test", type=int, metavar="PAGE", help="translate one page to stdout, write nothing")
    args = ap.parse_args()

    folder = BOOKS / args.slug / "pages"
    langs = args.lang or ["en", "ar"]
    tok, rows = token(), load_terms(args.slug)
    if args.test:
        for lang in langs:
            errs = translate_page(args.slug, args.test, lang, args.model, tok, rows, test=True)
            if errs:
                print("FAILED:", errs)
        return 0

    nums = sorted(int(m.group(1)) for f in folder.glob("p-*.md") if (m := re.fullmatch(r"p-(\d+)\.md", f.name)))
    if args.pages:
        a, _, b = args.pages.partition("-")
        nums = [n for n in nums if int(a) <= n <= int(b or a)]
    failed, streak = [], 0
    for n in nums:
        for lang in langs:
            dest = folder / lang / f"p-{n:03d}.md"
            if dest.exists() and not ct.check_page(folder / f"p-{n:03d}.md", dest, lang):
                continue
            t0 = time.time()
            print(f"p-{n:03d} [{lang}] …", end=" ", flush=True)
            errs = translate_page(args.slug, n, lang, args.model, tok, rows)
            print("ok" if not errs else f"FAILED ({len(errs)} errors)", f"{time.time() - t0:.0f}s", flush=True)
            if errs:
                failed.append((n, lang, errs[:3]))
                streak = streak + 1 if errs[0].startswith("no answer") else 0
                if streak >= 3:
                    print("\nThe service refused 3 pages in a row: probably the daily free limit. "
                          "Run the same command again later; finished pages are kept.")
                    break
            else:
                streak = 0
            time.sleep(PAUSE)
        if streak >= 3:
            break
    print(f"\nDone. {len(failed)} page(s) failed:" if failed else "\nDone. All pages pass the checker.")
    for n, lang, errs in failed:
        print(f"  p-{n:03d} [{lang}]: " + "; ".join(errs))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
