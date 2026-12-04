"""AI translation of blocks and section titles (Claude API), with a strict glossary and review states.

Rules (docs/PLAN.md §5):
- Arabic عبارات (Quran, hadith, fiqh texts) are never machine-translated; Arabic inside an Urdu
  paragraph (<ar>…</ar>) is kept verbatim in the translation.
- Reviewed/approved translations are never overwritten. If the Urdu changed afterwards they show
  as *stale* for a person to re-check.
- Every machine translation is stored with status "machine" and is labelled on the site.

One request per section (long sections split at block boundaries). The model returns strict JSON
{title, blocks:[{id, text}]}, so a translation can only land on the block it was produced for.
"""

import json
from dataclasses import dataclass, field

from django.db import transaction

from .models import Block, BlockRole, GlossaryTerm, Section, SectionKind, Translation, TranslationStatus

MODEL = "claude-opus-5-5"
EFFORT = "medium"
MAX_SOURCE_CHARS = 9000  # per request; keeps each answer well inside max_tokens
MAX_TOKENS = 32000
PRICE_PER_MTOK = {"input": 4.00, "output": 20.00}  # claude-opus-5-5 standard rates; batch is half

SKIP_ROLES = {BlockRole.ARABIC}
PROTECTED = {TranslationStatus.REVIEWED, TranslationStatus.APPROVED}
LANG_NAMES = {"en": "English", "ar": "Arabic"}

ROLE_GUIDE = {
    "source": "a passage QUOTED from another scholar's book that the author is reviewing — translate it faithfully as that scholar's words",
    "review": "the author's own text",
    "citation": "evidence quoted from another author",
    "heading": "a sub-heading",
    "note": "a footnote",
    "endorsement": "an endorsement (تقریظ) written by another scholar",
}

SYSTEM_PROMPT = """You translate Urdu works of Hanafi fiqh scholarship into {lang_name} for a reading website.
The books review contemporary Islamic banking practices; the author writes with respect for the
scholars he disagrees with, and the translation must keep that respectful tone exactly.

How to translate:
- Translate every sentence completely and faithfully. Do not summarise, omit, add, explain or comment.
- Keep anything inside <ar>…</ar> exactly as it is, tags included: Arabic text is never translated.
- Keep **bold** markers around the same words.
- References in brackets, e.g. (بدائع الصنائع ۵/۲۰۷، ط: رشیدیہ): transliterate the book title, use
  Western digits, keep the edition note, e.g. (Bada'i al-Sana'i 5/207, ed. Rashidiyya).
- Fiqh terms and honorifics: use the glossary renderings below exactly and consistently. For a
  technical term not in the glossary, transliterate it and add a short English gloss in parentheses
  the first time it appears in a block.
- Write clear, formal English prose. Keep paragraph breaks.
- Each block has a role: {roles}.

Glossary (Urdu → {lang_name}):
{glossary}

Return only the JSON object described by the schema: "title" is the translated section heading (or
"" when no heading is given), and "blocks" contains one entry per input block with the same id."""

OUTPUT_SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string"},
        "blocks": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"id": {"type": "integer"}, "text": {"type": "string"}},
                "required": ["id", "text"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["title", "blocks"],
    "additionalProperties": False,
}


@dataclass
class RequestSpec:
    custom_id: str
    section_id: int
    title: str | None  # Urdu heading to translate in this request, if needed
    blocks: list[dict] = field(default_factory=list)  # [{id, role, text}]

    @property
    def source_chars(self) -> int:
        return sum(len(b["text"]) for b in self.blocks) + len(self.title or "")


def system_blocks(lang: str) -> list[dict]:
    """Stable system prompt + glossary, marked for prompt caching (identical across requests)."""
    terms = GlossaryTerm.objects.filter(lang=lang).order_by("term_ur")
    glossary = "\n".join(f"- {t.term_ur} → {t.rendering}" + (f"  ({t.note})" if t.note else "") for t in terms)
    text = SYSTEM_PROMPT.format(
        lang_name=LANG_NAMES.get(lang, lang),
        roles="; ".join(f'"{k}" = {v}' for k, v in ROLE_GUIDE.items()),
        glossary=glossary or "(none yet)",
    )
    return [{"type": "text", "text": text, "cache_control": {"type": "ephemeral"}}]


def _needs(existing: Translation | None, retranslate: bool, current_hash: str | None) -> bool:
    if existing is None:
        return True
    if existing.status in PROTECTED:
        return False  # people's work is never overwritten
    if retranslate:
        return True
    return bool(current_hash and existing.source_hash != current_hash)  # machine draft gone stale


def plan_requests(sections, lang: str, retranslate: bool = False) -> tuple[list[RequestSpec], dict]:
    """Work out what needs translating. Returns (requests, stats)."""
    stats = {"blocks": 0, "titles": 0, "protected_stale": 0}
    specs: list[RequestSpec] = []
    sections = sections.exclude(kind__in=[SectionKind.TOC, SectionKind.FRONT]).prefetch_related(
        "blocks__translations", "translations")
    for section in sections:
        title_tr = next((t for t in section.translations.all() if t.lang == lang), None)
        title = section.title_ur if _needs(title_tr, retranslate, None) else None
        todo = []
        for block in section.blocks.all():
            if block.role in SKIP_ROLES or not block.text_ur.strip():
                continue
            tr = next((t for t in block.translations.all() if t.lang == lang), None)
            if tr and tr.status in PROTECTED and tr.source_hash != block.source_hash:
                stats["protected_stale"] += 1
            if _needs(tr, retranslate, block.source_hash):
                todo.append({"id": block.id, "role": block.role, "text": block.text_ur})
        if not todo and title is None:
            continue
        # Split long sections at block boundaries.
        chunk: list[dict] = []
        part = 0

        def flush():
            nonlocal chunk, part
            spec = RequestSpec(f"s{section.id}-p{part}", section.id, title if part == 0 else None, chunk)
            specs.append(spec)
            chunk, part = [], part + 1

        size = 0
        for b in todo:
            if chunk and size + len(b["text"]) > MAX_SOURCE_CHARS:
                flush()
                size = 0
            chunk.append(b)
            size += len(b["text"])
        if chunk or part == 0:
            flush()
        stats["blocks"] += len(todo)
        stats["titles"] += int(title is not None)
    return specs, stats


def user_message(spec: RequestSpec, book_title: str, lang: str) -> str:
    heading = f"Section heading to translate: {spec.title}" if spec.title else "No heading in this request; return \"\" as title."
    payload = json.dumps(spec.blocks, ensure_ascii=False)
    return f"Book: {book_title}\n{heading}\n\nBlocks (JSON):\n{payload}"


def request_params(spec: RequestSpec, book_title: str, lang: str, system: list[dict]) -> dict:
    return {
        "model": MODEL,
        "max_tokens": MAX_TOKENS,
        "system": system,
        "messages": [{"role": "user", "content": user_message(spec, book_title, lang)}],
        "output_config": {"effort": EFFORT, "format": {"type": "json_schema", "schema": OUTPUT_SCHEMA}},
    }


def estimate_cost(specs: list[RequestSpec], system: list[dict], batch: bool) -> dict:
    """Rough estimate, clearly labelled as such: Urdu ≈ 2 chars/token in, English output ≈ 1.2× the
    input tokens, plus thinking overhead. Run a small section first to calibrate."""
    sys_tokens = len(system[0]["text"]) // 3
    in_tokens = sum(s.source_chars // 2 + 300 for s in specs) + sys_tokens * len(specs) // 10  # system mostly cached
    out_tokens = int(sum(s.source_chars // 2 for s in specs) * 1.2 * 1.3)
    factor = 0.5 if batch else 1.0
    usd = factor * (in_tokens * PRICE_PER_MTOK["input"] + out_tokens * PRICE_PER_MTOK["output"]) / 1_000_000
    return {"requests": len(specs), "input_tokens≈": in_tokens, "output_tokens≈": out_tokens, "usd≈": round(usd, 2)}


class TranslationError(Exception):
    pass


def parse_message(message) -> dict:
    """Extract the JSON result from a Message, refusing anything incomplete."""
    if message.stop_reason == "refusal":
        raise TranslationError(f"refused ({getattr(message.stop_details, 'category', None)})")
    if message.stop_reason == "max_tokens":
        raise TranslationError("hit max_tokens — section too long; lower MAX_SOURCE_CHARS")
    text = next((b.text for b in message.content if b.type == "text"), None)
    if not text:
        raise TranslationError("no text in response")
    return json.loads(text)


@transaction.atomic
def apply_result(spec: RequestSpec, data: dict, lang: str, model: str) -> dict:
    """Store one request's translations. Ignores ids that were not in the request."""
    wanted = {b["id"] for b in spec.blocks}
    got = {int(b["id"]): b["text"].strip() for b in data.get("blocks", []) if b.get("text", "").strip()}
    counts = {"applied": 0, "missing": len(wanted - got.keys()), "unexpected": len(got.keys() - wanted), "protected": 0}
    blocks = Block.objects.in_bulk(wanted & got.keys())
    for block_id, block in blocks.items():
        tr, _ = Translation.objects.get_or_create(block=block, lang=lang, defaults={"text": ""})
        if tr.status in PROTECTED:
            counts["protected"] += 1
            continue
        tr.text, tr.status, tr.model, tr.source_hash = got[block_id], TranslationStatus.MACHINE, model, block.source_hash
        tr.save()
        counts["applied"] += 1
    if spec.title and data.get("title", "").strip():
        tr, _ = Translation.objects.get_or_create(section_id=spec.section_id, lang=lang, defaults={"text": ""})
        if tr.status not in PROTECTED:
            tr.text, tr.status, tr.model = data["title"].strip(), TranslationStatus.MACHINE, model
            tr.save()
            counts["applied_title"] = 1
    return counts


def spec_from_job(job_requests: dict, custom_id: str) -> RequestSpec:
    """Rebuild a RequestSpec from what was stored at submission time (batch collection)."""
    r = job_requests[custom_id]
    section = Section.objects.get(pk=r["section_id"])
    return RequestSpec(custom_id, section.id, r["title"], [{"id": i} for i in r["block_ids"]])
