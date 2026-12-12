"""Import translations made page-by-page (books/<slug>/pages/<lang>/p-NNN.md) into Translation rows.

    manage.py import_page_translations ijara-bunukiya --lang en [--dry-run]

Blocks are matched by rebuilding the outline from the stored Urdu pages and comparing it with the
sections/blocks in the database; a section edited since build_structure is skipped (reported).
Reviewed/approved translations are never overwritten. Run tools/check_translations.py first.
"""

import re

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from library.models import Book, Translation, TranslationStatus
from library.page_translations import assemble
from library.structure import _paragraphs, build_outline, COMMENT_RE

PROTECTED = {TranslationStatus.REVIEWED, TranslationStatus.APPROVED}
# The page files name the model that wrote each page (header line 2); a block can span pages.
MODEL_LABEL = "AI (page files; model per page header)"


def _source_count(text: str) -> int:
    return sum(1 for p in _paragraphs(text) if COMMENT_RE.sub("", p).strip())


class Command(BaseCommand):
    help = "Import page-file translations (pages/<lang>/p-NNN.md) into the database."

    def add_arguments(self, parser):
        parser.add_argument("slug")
        parser.add_argument("--lang", required=True, choices=["en", "ar"])
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, slug, lang, dry_run, **opts):
        try:
            book = Book.objects.get(slug=slug)
        except Book.DoesNotExist:
            raise CommandError(f"No book '{slug}'.")
        folder = settings.BOOKS_DIR / slug / "pages" / lang
        if not folder.is_dir():
            raise CommandError(f"No folder {folder}")

        pages = list(book.pages.order_by("number"))
        outline = build_outline([(p.number, p.text) for p in pages])
        counts = {p.number: _source_count(p.text) for p in pages}
        files = {}
        for f in folder.glob("p-*.md"):
            if m := re.fullmatch(r"p-(\d{3,4})\.md", f.name):
                files[int(m.group(1))] = f.read_text(encoding="utf-8")
        res = assemble(outline, counts, files, lang)

        sections = list(book.sections.order_by("order").prefetch_related("blocks__translations", "translations"))
        if len(sections) != len(outline):
            raise CommandError(f"Database has {len(sections)} sections, the pages give {len(outline)}: the "
                               "structure was changed since build_structure. Rebuild it or import by hand.")

        stats = dict(created=0, updated=0, protected=0, unchanged=0, skipped_sections=0)
        with transaction.atomic():
            for si, (draft, section) in enumerate(zip(outline, sections)):
                blocks = list(section.blocks.order_by("order"))
                if section.title_ur != draft.title or [b.text_ur for b in blocks] != [d.text for d in draft.blocks]:
                    stats["skipped_sections"] += 1
                    self.stderr.write(f"  {section.slug}: edited since build_structure — skipped")
                    continue
                if si in res.titles:
                    self._save(stats, lang, res.titles[si], section=section)
                for bi, block in enumerate(blocks):
                    if (si, bi) in res.blocks or (si, bi) in res.cites:
                        self._save(stats, lang, res.blocks.get((si, bi), ""), block=block,
                                   cite=res.cites.get((si, bi), ""))
            if dry_run:
                transaction.set_rollback(True)

        if res.missing_pages:
            self.stdout.write(f"pages without a {lang} file: {len(res.missing_pages)}")
        if res.mismatched_pages:
            self.stdout.write(self.style.WARNING(
                f"paragraph count differs (skipped, run tools/check_translations.py): "
                f"{sorted(res.mismatched_pages)[:20]}"))
        self.stdout.write(self.style.SUCCESS(
            f"{slug} [{lang}]{' (dry run)' if dry_run else ''}: " + ", ".join(f"{k} {v}" for k, v in stats.items())))

    def _save(self, stats, lang, text, block=None, section=None, cite=""):
        obj = block or section
        tr = next((t for t in obj.translations.all() if t.lang == lang), None)
        source_hash = block.source_hash if block else ""
        if tr and tr.status in PROTECTED:
            stats["protected"] += 1
            return
        if tr and tr.text == text and tr.cite == cite:
            if tr.model != MODEL_LABEL and tr.status == TranslationStatus.MACHINE:
                tr.model = MODEL_LABEL
                tr.save(update_fields=["model"])
            stats["unchanged"] += 1
            return
        if tr:
            tr.text, tr.cite, tr.status, tr.model, tr.source_hash = (
                text, cite, TranslationStatus.MACHINE, MODEL_LABEL, source_hash)
            tr.save()
            stats["updated"] += 1
        else:
            Translation.objects.create(block=block, section=section, lang=lang, text=text, cite=cite,
                                       status=TranslationStatus.MACHINE, model=MODEL_LABEL, source_hash=source_hash)
            stats["created"] += 1
