from django.core.management.base import BaseCommand

from library.models import Book
from library.templates_tagging import template_for


class Command(BaseCommand):
    help = "Set Section.template from headings (layout hints only). Re-run after import_book."

    def add_arguments(self, parser):
        parser.add_argument("slugs", nargs="*", help="Book slugs (default: all).")
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, *args, dry_run=False, **opts):
        books = Book.objects.all()
        if opts.get("slugs"):
            books = books.filter(slug__in=opts["slugs"])
        for book in books:
            counts: dict[str, int] = {}
            sections = list(book.sections.select_related("parent").order_by("order"))
            by_id = {s.id: s for s in sections}
            changed = []
            for s in sections:
                parent = by_id.get(s.parent_id)
                new = template_for(s.title_ur, parent.template if parent else "")
                counts[new or "-"] = counts.get(new or "-", 0) + 1
                if new != s.template:
                    s.template = new
                    changed.append(s)
            if changed and not dry_run:
                type(sections[0]).objects.bulk_update(changed, ["template"])
            summary = ", ".join(f"{k}={v}" for k, v in sorted(counts.items()))
            self.stdout.write(f"{book.slug} [{book.reading_mode}]: {len(changed)} changed · {summary}")
