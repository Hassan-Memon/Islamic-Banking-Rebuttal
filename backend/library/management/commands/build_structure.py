"""Build a book's draft outline (sections + role-tagged blocks) from its pages.

This REPLACES the book's sections and blocks, so it is meant for the start of editing.
It refuses to run once any section has left draft status, unless --force is given.
"""

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from simple_history.utils import bulk_create_with_history

from library.models import Block, Book, PageStatus, Section, Status
from library.structure import build_outline
from library.text import normalize_for_search


class Command(BaseCommand):
    help = "Rebuild a book's sections and blocks from its pages (draft structure for editors)."

    def add_arguments(self, parser):
        parser.add_argument("slug")
        parser.add_argument("--verified-only", action="store_true", help="Use only pages marked verified.")
        parser.add_argument("--force", action="store_true", help="Rebuild even if sections were reviewed/published.")

    @transaction.atomic
    def handle(self, slug, verified_only, force, **opts):
        try:
            book = Book.objects.get(slug=slug)
        except Book.DoesNotExist:
            raise CommandError(f"No book '{slug}'.")
        if not force and book.sections.exclude(status=Status.DRAFT).exists():
            raise CommandError("Some sections are in review or published; rebuilding would discard edits. "
                               "Use --force if that is intended.")

        pages = book.pages.order_by("number")
        if verified_only:
            pages = pages.filter(status=PageStatus.VERIFIED)
        outline = build_outline([(p.number, p.text) for p in pages])
        if not outline:
            raise CommandError("No pages to structure.")

        book.sections.all().delete()
        parent = None
        blocks: list[Block] = []
        for order, draft in enumerate(outline, start=1):
            section = Section.objects.create(
                book=book, kind=draft.kind, title_ur=draft.title, slug=f"s{order:03d}", order=order,
                page_from=draft.page_from, page_to=draft.page_to,
                parent=parent if draft.level == 2 else None,
            )
            if draft.level == 1:
                parent = section
            for i, b in enumerate(draft.blocks, start=1):
                blocks.append(Block(
                    section=section, order=i, role=b.role, text_ur=b.text, cite_ref=b.cite_ref,
                    page_from=b.page_from, page_to=b.page_to,
                    search_text=normalize_for_search(f"{b.text} {b.cite_ref}"),
                ))
        bulk_create_with_history(blocks, Block, batch_size=500)
        self.stdout.write(self.style.SUCCESS(
            f"{slug}: {len(outline)} sections, {len(blocks)} blocks from {pages.count()} pages."))
