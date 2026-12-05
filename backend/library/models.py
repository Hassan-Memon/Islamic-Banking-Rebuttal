"""Content model: Book → Section (tree) → Block, plus scanned Pages for proofreading.

See docs/PLAN.md §3. A Block's `role` drives how the reader site colours and labels it:
quoted text under discussion (اقتباس) vs. the author's review (جائزہ) vs. Arabic evidence.
"""

import hashlib

from django.conf import settings
from django.contrib.postgres.indexes import GinIndex
from django.db import models
from django.utils import timezone
from simple_history.models import HistoricalRecords

from .text import normalize_for_search


class Status(models.TextChoices):
    DRAFT = "draft", "Draft"
    REVIEW = "review", "In review"
    PUBLISHED = "published", "Published"


class Person(models.Model):
    """An author or scholar. Honorifics are stored once and rendered everywhere, exactly as the book writes them."""

    name_ur = models.CharField(max_length=200)
    name_en = models.CharField(max_length=200, blank=True)
    honorific_prefix_ur = models.CharField(max_length=200, blank=True, help_text="e.g. حضرت مولانا مفتی")
    honorific_suffix_ur = models.CharField(max_length=100, blank=True, help_text="e.g. صاحب مدظلہ / رحمہ اللہ")
    display_en = models.CharField(max_length=300, blank=True,
                                  help_text="Full name with honorifics as the English site shows it.")
    display_ar = models.CharField(max_length=300, blank=True,
                                  help_text="Full name with honorifics as the Arabic site shows it.")
    slug = models.SlugField(unique=True)
    history = HistoricalRecords()

    class Meta:
        verbose_name_plural = "people"

    def __str__(self):
        return self.name_ur

    @property
    def full_name_ur(self) -> str:
        return " ".join(p for p in (self.honorific_prefix_ur, self.name_ur, self.honorific_suffix_ur) if p)


class Work(models.Model):
    """Any book cited or quoted (e.g. «غیر سودی بینکاری», بدائع الصنائع)."""

    title_ur = models.CharField(max_length=300)
    title_en = models.CharField(max_length=300, blank=True)
    title_ar = models.CharField(max_length=300, blank=True)
    author = models.ForeignKey(Person, null=True, blank=True, on_delete=models.SET_NULL, related_name="works")
    edition = models.CharField(max_length=200, blank=True)
    history = HistoricalRecords()

    def __str__(self):
        return self.title_ur


class ReadingMode(models.TextChoices):
    REVIEW = "review", "جائزہ / two-voice review"
    PRIMER = "primer", "تعلیمی / primer (terms → principles → rulings)"
    DOSSIER = "dossier", "تجزیہ / dossier (one contract, clause by clause)"


class Book(models.Model):
    """A book published on the site."""

    slug = models.SlugField(unique=True, help_text="Also the folder name under BOOKS_DIR.")
    title_ur = models.CharField(max_length=300)
    title_en = models.CharField(max_length=300, blank=True)
    title_ar = models.CharField(max_length=300, blank=True)
    subtitle_ur = models.CharField(max_length=500, blank=True)
    subtitle_en = models.CharField(max_length=500, blank=True)
    subtitle_ar = models.CharField(max_length=500, blank=True)
    author = models.ForeignKey(Person, null=True, blank=True, on_delete=models.SET_NULL, related_name="books")
    reviews_work = models.ForeignKey(
        Work, null=True, blank=True, on_delete=models.SET_NULL, related_name="reviewed_by_books",
        help_text="The work this book reviews, if any (drives the two-voice layout).",
    )
    publisher_ur = models.CharField(max_length=300, blank=True)
    description_ur = models.TextField(blank=True)
    cover_url = models.URLField(blank=True)
    pdf_url = models.URLField(blank=True)
    reading_mode = models.CharField(
        max_length=20, choices=ReadingMode.choices, default=ReadingMode.REVIEW,
        help_text="Which reader layout the site uses for this book.",
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)
    order = models.PositiveIntegerField(default=0)
    history = HistoricalRecords()

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.title_ur


class BookFile(models.Model):
    """A downloadable file of a book (the page-locked Word file or its PDF) in one language."""

    class Kind(models.TextChoices):
        PDF = "pdf", "PDF"
        DOCX = "docx", "Word (.docx)"

    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="files")
    lang = models.CharField(max_length=8, help_text="ur, en or ar")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    url = models.CharField(max_length=500, help_text="Public URL, or a site path such as /files/<slug>/<name>.")
    size_bytes = models.PositiveBigIntegerField(default=0)
    published = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["book", "order", "lang", "kind"]
        constraints = [models.UniqueConstraint(fields=["book", "lang", "kind"], name="unique_book_file")]

    def __str__(self):
        return f"{self.book.slug} [{self.lang}] {self.kind}"


class PageStatus(models.TextChoices):
    DRAFT = "draft", "Draft (AI transcription)"
    VERIFIED = "verified", "Verified against scan"


class Page(models.Model):
    """One scanned page and its transcription. Proofread in the admin desk, then structured into blocks."""

    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="pages")
    number = models.PositiveIntegerField(help_text="PDF page number (scan file p-NNN).")
    printed_number = models.CharField(max_length=20, blank=True, help_text="Page number printed in the book.")
    text = models.TextField(help_text="Transcription in the markup of docs/TRANSCRIPTION_RULES.md.")
    status = models.CharField(max_length=20, choices=PageStatus.choices, default=PageStatus.DRAFT)
    verified_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    verified_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True, help_text="Proofreader notes.")
    history = HistoricalRecords()

    class Meta:
        ordering = ["book", "number"]
        constraints = [models.UniqueConstraint(fields=["book", "number"], name="unique_page_per_book")]

    def __str__(self):
        return f"{self.book.slug} p.{self.number}"

    @property
    def doubt_count(self) -> int:
        return self.text.count("[?]") + self.text.count("[ناخوانا]")

    def mark_verified(self, user):
        self.status = PageStatus.VERIFIED
        self.verified_by = user
        self.verified_at = timezone.now()


class SectionKind(models.TextChoices):
    FRONT = "front", "Front matter"
    TOC = "toc", "Table of contents"
    CHAPTER = "chapter", "باب / chapter"
    ISSUE = "issue", "مسئلہ / issue"
    APPENDIX = "appendix", "ضمیمہ / appendix"


class Section(models.Model):
    """A node in a book's outline. One `issue` section = one reader page = one search intent."""

    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="sections")
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.CASCADE, related_name="children")
    kind = models.CharField(max_length=20, choices=SectionKind.choices, default=SectionKind.CHAPTER)
    title_ur = models.CharField(max_length=500)
    question_ur = models.CharField(
        max_length=500, blank=True,
        help_text="Plain-language question shown above the book's heading (SEO), e.g. کیا اسلامی بینک کی مضاربت میں…؟",
    )
    slug = models.SlugField(max_length=120)
    order = models.PositiveIntegerField(default=0)
    page_from = models.PositiveIntegerField(null=True, blank=True)
    page_to = models.PositiveIntegerField(null=True, blank=True)
    template = models.CharField(
        default="",
        max_length=20, blank=True,
        help_text="Layout hint set by `tag_templates` from the heading (term, reason, evidence, …). Layout only, never content.",
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)
    history = HistoricalRecords()

    class Meta:
        ordering = ["book", "order"]
        constraints = [models.UniqueConstraint(fields=["book", "slug"], name="unique_section_slug_per_book")]

    def __str__(self):
        return self.title_ur


class BlockRole(models.TextChoices):
    SOURCE = "source", "اقتباس — quoted text under discussion"
    REVIEW = "review", "جائزہ — the author's review"
    ARABIC = "arabic", "عبارت — Arabic evidence (Quran, hadith, fiqh)"
    CITATION = "citation", "Quoted evidence from another author"
    HEADING = "heading", "Sub-heading inside a section"
    NOTE = "note", "Footnote / editorial note"
    ENDORSEMENT = "endorsement", "تقریظ — endorsement"


class Block(models.Model):
    """A paragraph-level unit of text with a role. Translations attach here."""

    section = models.ForeignKey(Section, on_delete=models.CASCADE, related_name="blocks")
    order = models.PositiveIntegerField(default=0)
    role = models.CharField(max_length=20, choices=BlockRole.choices, default=BlockRole.REVIEW)
    text_ur = models.TextField(help_text="Original text exactly as printed (may contain <ar>…</ar> spans).")
    cite_ref = models.CharField(max_length=500, blank=True, help_text="Reference as printed, e.g. (بدائع الصنائع ۵/۲۰۷)")
    speaker = models.ForeignKey(Person, null=True, blank=True, on_delete=models.SET_NULL, related_name="blocks")
    work = models.ForeignKey(Work, null=True, blank=True, on_delete=models.SET_NULL, related_name="blocks")
    page_from = models.PositiveIntegerField(null=True, blank=True)
    page_to = models.PositiveIntegerField(null=True, blank=True)
    search_text = models.TextField(blank=True, editable=False)
    history = HistoricalRecords()

    class Meta:
        ordering = ["section", "order"]
        indexes = [GinIndex(name="block_search_trgm", fields=["search_text"], opclasses=["gin_trgm_ops"])]

    def __str__(self):
        return f"{self.get_role_display()[:12]}: {self.text_ur[:60]}"

    @property
    def source_hash(self) -> str:
        return hashlib.sha256(self.text_ur.encode("utf-8")).hexdigest()[:16]

    def save(self, *args, **kwargs):
        self.search_text = normalize_for_search(f"{self.text_ur} {self.cite_ref}")
        super().save(*args, **kwargs)


class TranslationStatus(models.TextChoices):
    MACHINE = "machine", "Machine translation (not reviewed)"
    REVIEWED = "reviewed", "Reviewed"
    APPROVED = "approved", "Approved"


class Translation(models.Model):
    """A translation of one Block or one Section title into one language."""

    block = models.ForeignKey(Block, null=True, blank=True, on_delete=models.CASCADE, related_name="translations")
    section = models.ForeignKey(Section, null=True, blank=True, on_delete=models.CASCADE, related_name="translations")
    lang = models.CharField(max_length=8, help_text="ISO code, e.g. en, ar")
    text = models.TextField()
    cite = models.CharField(max_length=500, blank=True, help_text="The block's reference line, translated.")
    status = models.CharField(max_length=20, choices=TranslationStatus.choices, default=TranslationStatus.MACHINE)
    model = models.CharField(max_length=80, blank=True, help_text="AI model that produced the draft, if any.")
    source_hash = models.CharField(max_length=16, blank=True, help_text="Hash of the original when translated.")
    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    updated_at = models.DateTimeField(auto_now=True)
    history = HistoricalRecords()

    class Meta:
        constraints = [
            models.CheckConstraint(
                name="translation_has_exactly_one_target",
                condition=(models.Q(block__isnull=False, section__isnull=True)
                           | models.Q(block__isnull=True, section__isnull=False)),
            ),
            models.UniqueConstraint(fields=["block", "lang"], name="unique_block_translation"),
            models.UniqueConstraint(fields=["section", "lang"], name="unique_section_translation"),
        ]

    def __str__(self):
        return f"[{self.lang}] {self.text[:60]}"

    @property
    def is_stale(self) -> bool:
        """True when the original block changed after this translation was made."""
        return bool(self.block_id and self.source_hash and self.source_hash != self.block.source_hash)


class TranslationJob(models.Model):
    """An AI translation run (one Message Batch, or one synchronous run) for audit and result collection."""

    class Mode(models.TextChoices):
        BATCH = "batch", "Batch (50% price, async)"
        SYNC = "sync", "Synchronous"

    class State(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        COLLECTED = "collected", "Results applied"
        FAILED = "failed", "Failed"

    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="translation_jobs")
    lang = models.CharField(max_length=8)
    model = models.CharField(max_length=80)
    mode = models.CharField(max_length=10, choices=Mode.choices)
    batch_id = models.CharField(max_length=120, blank=True)
    state = models.CharField(max_length=20, choices=State.choices, default=State.SUBMITTED)
    requests = models.JSONField(default=dict, help_text="custom_id → list of block ids (and section id for titles).")
    summary = models.JSONField(default=dict, blank=True, help_text="Counts and token usage after collection.")
    created_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.book.slug} → {self.lang} ({self.mode}, {self.state})"


class GlossaryTerm(models.Model):
    """Fixed rendering of a fiqh term per language, given to the translator (AI or human)."""

    term_ur = models.CharField(max_length=200)
    lang = models.CharField(max_length=8)
    rendering = models.CharField(max_length=300)
    note = models.TextField(blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["term_ur", "lang"], name="unique_glossary_term")]

    def __str__(self):
        return f"{self.term_ur} → {self.rendering} ({self.lang})"


class Correction(models.Model):
    """A reader-submitted correction ("تصحیح بھیجیں"), tied to the exact block."""

    class State(models.TextChoices):
        NEW = "new", "New"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Not applicable"

    block = models.ForeignKey(Block, null=True, blank=True, on_delete=models.SET_NULL, related_name="corrections")
    section = models.ForeignKey(Section, null=True, blank=True, on_delete=models.SET_NULL)
    message = models.TextField()
    contact = models.CharField(max_length=200, blank=True)
    state = models.CharField(max_length=20, choices=State.choices, default=State.NEW)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.message[:60]
