"""Public read API consumed by the Next.js static build (and the corrections form)."""

import os

from django.contrib.postgres.search import TrigramWordSimilarity
from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from ninja import NinjaAPI, Schema

from .models import Block, Book, Correction, Section, Status, Translation
from .text import normalize_for_search

api = NinjaAPI(title="Islamic Banking Rebuttal API", version="1")

# Development: show drafts so the site can be previewed before anything is published.
INCLUDE_DRAFTS = os.environ.get("API_INCLUDE_DRAFTS", "0") == "1"


def visible(qs):
    return qs if INCLUDE_DRAFTS else qs.filter(status=Status.PUBLISHED)


# ── Schemas ───────────────────────────────────────────────────────────
class PersonOut(Schema):
    slug: str
    name_ur: str
    name_en: str
    full_name_ur: str
    display_en: str
    display_ar: str


class BookFileOut(Schema):
    lang: str
    kind: str
    url: str
    size_bytes: int


class BookSummary(Schema):
    slug: str
    title_ur: str
    title_en: str
    title_ar: str
    subtitle_ur: str
    subtitle_en: str
    subtitle_ar: str
    description_ur: str
    cover_url: str
    pdf_url: str
    author: PersonOut | None
    reviews_work_title_ur: str | None = None
    reviews_work_title_en: str | None = None
    reviews_work_title_ar: str | None = None
    reading_mode: str
    languages: list[str]
    files: list[BookFileOut]

    @staticmethod
    def resolve_reviews_work_title_ur(obj):
        return obj.reviews_work.title_ur if obj.reviews_work else None

    @staticmethod
    def resolve_reviews_work_title_en(obj):
        return obj.reviews_work.title_en if obj.reviews_work else None

    @staticmethod
    def resolve_reviews_work_title_ar(obj):
        return obj.reviews_work.title_ar if obj.reviews_work else None

    @staticmethod
    def resolve_languages(obj):
        """Urdu always; a translation language once any block of the book is translated into it."""
        langs = (Translation.objects.filter(block__section__book=obj)
                 .values_list("lang", flat=True).distinct())
        return ["ur", *sorted(set(langs))]

    @staticmethod
    def resolve_files(obj):
        return list(obj.files.filter(published=True))


class TranslationOut(Schema):
    lang: str
    text: str
    cite: str
    status: str
    stale: bool

    @staticmethod
    def resolve_stale(obj):
        return obj.is_stale


class BlockOut(Schema):
    id: int
    role: str
    text_ur: str
    cite_ref: str
    page_from: int | None
    page_to: int | None
    speaker: PersonOut | None
    work_title_ur: str | None = None
    translations: list[TranslationOut]

    @staticmethod
    def resolve_work_title_ur(obj):
        return obj.work.title_ur if obj.work else None

    @staticmethod
    def resolve_translations(obj):
        return list(obj.translations.all())


class SectionNode(Schema):
    slug: str
    title_ur: str
    question_ur: str
    kind: str
    template: str
    order: int
    parent_slug: str | None
    page_from: int | None
    page_to: int | None
    title_translations: dict[str, str]

    @staticmethod
    def resolve_parent_slug(obj):
        return obj.parent.slug if obj.parent_id else None

    @staticmethod
    def resolve_title_translations(obj):
        return {t.lang: t.text for t in obj.translations.all()}


class SectionFull(SectionNode):
    blocks: list[BlockOut]

    @staticmethod
    def resolve_blocks(obj):
        return list(obj.blocks.all())


class BookExport(BookSummary):
    sections: list[SectionFull]

    @staticmethod
    def resolve_sections(obj):
        return obj.sections_list  # prefetched in export_book


class SearchHit(Schema):
    book_slug: str
    section_slug: str
    section_title_ur: str
    block_id: int
    role: str
    excerpt_ur: str


class CorrectionIn(Schema):
    block_id: int | None = None
    section_slug: str | None = None
    book_slug: str | None = None
    message: str
    contact: str = ""
    website: str = ""  # honeypot: humans leave it empty


# ── Endpoints ─────────────────────────────────────────────────────────
def _books():
    return visible(Book.objects.select_related("author", "reviews_work"))


def _sections(book):
    blocks = Block.objects.select_related("speaker", "work").prefetch_related(
        Prefetch("translations", queryset=Translation.objects.select_related("block"))
    ).order_by("order")
    return visible(book.sections.select_related("parent")).prefetch_related(
        "translations", Prefetch("blocks", queryset=blocks)
    ).order_by("order")


@api.get("/books", response=list[BookSummary])
def list_books(request):
    return list(_books())


@api.get("/books/{slug}/export", response=BookExport)
def export_book(request, slug: str):
    """Everything needed to render one book statically, in a single request."""
    book = get_object_or_404(_books(), slug=slug)
    book.sections_list = list(_sections(book))
    return book


@api.get("/books/{slug}/sections/{section_slug}", response=SectionFull)
def get_section(request, slug: str, section_slug: str):
    book = get_object_or_404(_books(), slug=slug)
    return get_object_or_404(_sections(book), slug=section_slug)


@api.get("/search", response=list[SearchHit])
def search(request, q: str, book: str | None = None, limit: int = 30):
    """Admin/preview search (the public site uses the static Pagefind index)."""
    term = normalize_for_search(q)
    if len(term) < 2:
        return []
    qs = Block.objects.select_related("section__book").filter(section__in=visible(Section.objects.all()))
    if book:
        qs = qs.filter(section__book__slug=book)
    qs = (qs.annotate(sim=TrigramWordSimilarity(term, "search_text"))
          .filter(sim__gte=0.4).order_by("-sim")[: min(limit, 100)])
    return [
        SearchHit(book_slug=b.section.book.slug, section_slug=b.section.slug, section_title_ur=b.section.title_ur,
                  block_id=b.id, role=b.role, excerpt_ur=b.text_ur[:240])
        for b in qs
    ]


@api.post("/corrections")
def submit_correction(request, payload: CorrectionIn):
    if payload.website or not payload.message.strip():
        return {"ok": True}  # silently drop bots
    block = Block.objects.filter(pk=payload.block_id).first() if payload.block_id else None
    section = block.section if block else Section.objects.filter(
        book__slug=payload.book_slug, slug=payload.section_slug).first()
    Correction.objects.create(block=block, section=section, message=payload.message.strip()[:5000],
                              contact=payload.contact.strip()[:200])
    return {"ok": True}
