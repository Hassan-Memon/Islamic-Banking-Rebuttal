"""Check page-by-page translations against the Urdu transcription (no database needed).

    python tools/check_translations.py <slug> [--lang en|ar] [--pages 1-20]

For every books/<slug>/pages/p-NNN.md it checks books/<slug>/pages/<lang>/p-NNN.md:
  - the file exists and starts with the printed-page and lang comments
  - same number of paragraphs (text between blank lines; comment-only paragraphs ignored)
  - each paragraph keeps its type: heading level, quote (>), footnote rule (---), table
  - the <ar>…</ar> spans are kept: identical in English, identical after letter-form
    normalisation in Arabic
  - English has no stray Urdu outside <ar>; Arabic has no Urdu-only letters
  - the header's `source-sha:` equals the first 8 hex digits of SHA-256 of the Urdu file, so a page
    whose Urdu was corrected after translating is reported as stale (--stale lists only those)
Exit code 1 when any error is found. Book text is never printed in full, only short snippets.
"""

import argparse
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COMMENT_RE = re.compile(r"<!--.*?-->", re.S)
AR_RE = re.compile(r"<ar>(.*?)</ar>", re.S)
GLOSS_RE = re.compile(r"<gloss>.*?</gloss>", re.S)
ARABIC_SCRIPT = re.compile(r"[؀-ۿݐ-ݿ]")
URDU_ONLY = re.compile(r"[ٹڈڑںےۓگپچژیکہۃھ۰-۹]")
TO_ARABIC = str.maketrans({"ک": "ك", "ہ": "ه", "ۃ": "ة", "ھ": "ه", **{chr(0x06F0 + i): chr(0x0660 + i) for i in range(10)}})


def paragraphs(text: str) -> list[str]:
    """Blank-line separated paragraphs; those that are only comments are dropped."""
    out = []
    for p in re.split(r"\n\s*\n", text):
        if COMMENT_RE.sub("", p).strip():
            out.append(p.strip())
    return out


def kind(p: str) -> str:
    body = COMMENT_RE.sub("", p).strip()
    first = body.splitlines()[0]
    if m := re.match(r"(#{1,3})\s", first):
        return "h" + str(len(m.group(1)))
    if body == "---":
        return "rule"
    if all(ln.startswith(">") for ln in body.splitlines()):
        return "quote"
    if first.startswith("|"):
        return "table"
    return "text"


def ar_normal(s: str) -> str:
    """Compare Arabic spans ignoring Urdu/Arabic letter-form differences and spacing."""
    s = s.translate(TO_ARABIC)
    s = re.sub(r"[یيى]", "ي", s)
    return re.sub(r"\s+", " ", s).strip()


def snippet(s: str, n: int = 40) -> str:
    s = re.sub(r"\s+", " ", s).strip()
    return s[:n] + ("…" if len(s) > n else "")


SHA_RE = re.compile(r"source-sha:\s*([0-9a-f]{8})")


def source_sha(src: Path) -> str:
    return hashlib.sha256(src.read_bytes()).hexdigest()[:8]


def stale(src: Path, t_text: str) -> str | None:
    m = SHA_RE.search(t_text[:400])
    if not m:
        return "no source-sha in the header"
    if m.group(1) != source_sha(src):
        return f"stale: the Urdu source changed since translation (source-sha {m.group(1)} ≠ {source_sha(src)})"
    return None


def check_page(src: Path, out: Path, lang: str) -> list[str]:
    if not out.exists():
        return ["missing"]
    errors = []
    s_text, t_text = src.read_text(encoding="utf-8"), out.read_text(encoding="utf-8")
    head = t_text.lstrip().splitlines()[:2]
    if not head or "printed page" not in head[0]:
        errors.append("first line is not the <!-- printed page: … --> comment")
    if f"lang: {lang}" not in t_text[:300]:
        errors.append(f"no <!-- lang: {lang}; … --> comment at the top")
    if problem := stale(src, t_text):
        errors.append(problem)

    s_paras, t_paras = paragraphs(s_text), paragraphs(t_text)
    if len(s_paras) != len(t_paras):
        errors.append(f"paragraph count {len(t_paras)} ≠ source {len(s_paras)}")
    for i, (s, t) in enumerate(zip(s_paras, t_paras), 1):
        if kind(s) != kind(t):
            errors.append(f"¶{i}: type {kind(t)} ≠ source {kind(s)} («{snippet(COMMENT_RE.sub('', s))}»)")
        s_ar, t_ar = AR_RE.findall(s), AR_RE.findall(t)
        if len(s_ar) != len(t_ar):
            errors.append(f"¶{i}: {len(t_ar)} <ar> spans ≠ source {len(s_ar)}")
        else:
            for a, b in zip(s_ar, t_ar):
                same = a.strip() == b.strip() if lang == "en" else ar_normal(a) == ar_normal(b)
                if not same:
                    errors.append(f"¶{i}: <ar> span changed («{snippet(b)}»)")
        outside = GLOSS_RE.sub("", AR_RE.sub("", COMMENT_RE.sub("", t)))
        if lang == "en" and len(ARABIC_SCRIPT.findall(outside)) > 3:
            errors.append(f"¶{i}: Urdu/Arabic letters outside <ar> («{snippet(outside)}»)")
        if lang == "ar":
            bad = set(URDU_ONLY.findall(AR_RE.sub("", COMMENT_RE.sub("", t))))  # <ar> spans are checked against the source above
            if bad:
                errors.append(f"¶{i}: Urdu-only letters {''.join(sorted(bad))} («{snippet(t)}»)")
    return errors


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--lang", choices=["en", "ar"], action="append", help="default: both")
    ap.add_argument("--pages", help="range, e.g. 1-20")
    ap.add_argument("--stale", action="store_true", help="only list pages whose Urdu changed")
    ap.add_argument("--sha", metavar="PAGE", help="print the source-sha for p-PAGE and exit")
    args = ap.parse_args()
    folder = ROOT / "books" / args.slug / "pages"
    sources = sorted(folder.glob("p-[0-9][0-9][0-9].md"))
    if args.pages:
        lo, _, hi = args.pages.partition("-")
        sources = [p for p in sources if int(lo) <= int(p.stem[2:]) <= int(hi or lo)]
    if not sources:
        print(f"no pages in {folder}")
        return 1
    if args.sha:
        print(source_sha(folder / f"p-{int(args.sha):03d}.md"))
        return 0
    if args.stale:
        found = 0
        for lang in args.lang or ["en", "ar"]:
            for src in sources:
                out = folder / lang / src.name
                if out.exists() and (problem := stale(src, out.read_text(encoding="utf-8"))):
                    found += 1
                    print(f"[{lang}] {src.name}: {problem}")
        print(f"{found} stale page file(s)")
        return 1 if found else 0

    failed = 0
    for lang in args.lang or ["en", "ar"]:
        done = ok = 0
        missing = []
        for src in sources:
            errs = check_page(src, folder / lang / src.name, lang)
            if errs == ["missing"]:
                missing.append(src.stem)
                continue
            done += 1
            if errs:
                failed += 1
                print(f"[{lang}] {src.name}")
                for e in errs:
                    print(f"    {e}")
            else:
                ok += 1
        print(f"[{lang}] {done}/{len(sources)} pages translated, {ok} pass, {done - ok} with errors"
              + (f", missing: {missing[0]}…{missing[-1]} ({len(missing)})" if missing else ""))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
