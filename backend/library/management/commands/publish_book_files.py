"""Publish a book's page-locked Word/PDF files (books/<slug>/deliver/) as downloads on the site.

    manage.py publish_book_files ijara-bunukiya                 # copy into web/public/files/<slug>/
    manage.py publish_book_files ijara-bunukiya --base-url https://files.example.org/books
                                                                # files were uploaded to R2 by hand

Without --base-url the files are copied into the static site (served from /files/<slug>/…). Cloudflare
Pages refuses files above 25 MiB, so larger files are skipped there and must go to R2 (--base-url).
Each run upserts one BookFile row per (language, kind) found; rebuild the site afterwards.
"""

import re
import shutil

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from library.models import Book, BookFile

PAGES_LIMIT = 25 * 1024 * 1024
NAME_RE = re.compile(r"^(?P<slug>.+)-(?P<lang>ur|en|ar)\.(?P<kind>pdf|docx)$")
ORDER = {"ur": 0, "en": 1, "ar": 2}


class Command(BaseCommand):
    help = "Register the delivered Word/PDF files of a book as public downloads."

    def add_arguments(self, parser):
        parser.add_argument("slug")
        parser.add_argument("--base-url", default="", help="Public base URL where the files were uploaded.")
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, slug, base_url, dry_run, **opts):
        try:
            book = Book.objects.get(slug=slug)
        except Book.DoesNotExist:
            raise CommandError(f"No book '{slug}'.")
        deliver = settings.BOOKS_DIR / slug / "deliver"
        if not deliver.is_dir():
            raise CommandError(f"No folder {deliver}")
        target = settings.SITE_PUBLIC_DIR / "files" / slug

        done = 0
        for f in sorted(deliver.iterdir()):
            m = NAME_RE.match(f.name)
            if not m or m["slug"] != slug:
                continue
            size = f.stat().st_size
            if base_url:
                url = f"{base_url.rstrip('/')}/{slug}/{f.name}"
            elif size > PAGES_LIMIT:
                self.stdout.write(self.style.WARNING(
                    f"  skip {f.name}: {size / 2**20:.1f} MiB is over the 25 MiB static-site limit — "
                    "upload it to R2 and rerun with --base-url"))
                continue
            else:
                url = f"/files/{slug}/{f.name}"
                if not dry_run:
                    target.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(f, target / f.name)
            if not dry_run:
                BookFile.objects.update_or_create(
                    book=book, lang=m["lang"], kind=m["kind"],
                    defaults=dict(url=url, size_bytes=size, published=True, order=ORDER[m["lang"]]))
            done += 1
            self.stdout.write(f"  {m['lang']} {m['kind']:4} {size / 2**20:6.1f} MiB  {url}")
        self.stdout.write(self.style.SUCCESS(f"{slug}: {done} file(s){' (dry run)' if dry_run else ''}"))
