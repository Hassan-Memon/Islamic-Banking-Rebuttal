"""Load transcribed pages (BOOKS_DIR/<slug>/pages/p-NNN.md) into Page rows.

Verified pages are never overwritten unless --force is given, so re-running after
re-transcribing a few pages is safe.
"""

import re

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from library.models import Book, Page, PageStatus
from library.structure import PRINTED_RE

FILE_RE = re.compile(r"^p-(\d{3,4})\.md$")


class Command(BaseCommand):
    help = "Import page transcriptions for a book from BOOKS_DIR."

    def add_arguments(self, parser):
        parser.add_argument("slug")
        parser.add_argument("--force", action="store_true", help="Also overwrite verified pages.")

    def handle(self, slug, force, **opts):
        try:
            book = Book.objects.get(slug=slug)
        except Book.DoesNotExist:
            raise CommandError(f"No book '{slug}'. Run seed_books or create it in the admin first.")
        folder = settings.BOOKS_DIR / slug / "pages"
        if not folder.is_dir():
            raise CommandError(f"Folder not found: {folder}")

        existing = {p.number: p for p in book.pages.all()}
        created = updated = skipped = 0
        for path in sorted(folder.iterdir()):
            m = FILE_RE.match(path.name)
            if not m:
                continue
            number = int(m.group(1))
            text = path.read_text(encoding="utf-8").strip()
            pm = PRINTED_RE.search(text)
            printed = pm.group(1) if pm and pm.group(1) != "none" else ""
            page = existing.get(number)
            if page is None:
                Page.objects.create(book=book, number=number, printed_number=printed, text=text)
                created += 1
            elif page.status == PageStatus.VERIFIED and not force:
                skipped += 1
            elif page.text != text or page.printed_number != printed:
                page.text, page.printed_number = text, printed
                page.save()
                updated += 1
        self.stdout.write(self.style.SUCCESS(
            f"{slug}: {created} created, {updated} updated, {skipped} verified pages kept."))
