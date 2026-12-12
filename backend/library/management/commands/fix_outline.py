"""Correct a published book's outline in place: `kind` and `parent` only (library/outline_fix.py).

Blocks, titles, translations and status are untouched, so it is safe on a book that has left draft.
Prints every change; writes only with --apply.

    uv run python manage.py fix_outline ghair-soodi-bankari-munsifana-jaiza-2 --end s124
    uv run python manage.py fix_outline ghair-soodi-bankari-munsifana-jaiza-2 --end s124 --apply
    uv run python manage.py fix_outline --all --check     # CI: exit 1 if any book would change

`--end`: the first top-level section after the last numbered مسئلہ that is no longer part of it
(the book does not mark where that discussion ends; an editor decides).
"""

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from library.models import Book
from library.outline_fix import Sec, new_parents, toc_continuations


class Command(BaseCommand):
    help = "Correct a book's section kinds and nesting from its own numbering (dry run unless --apply)."

    def add_arguments(self, parser):
        parser.add_argument("slug", nargs="?")
        parser.add_argument("--all", action="store_true", help="every book (with --check)")
        parser.add_argument("--check", action="store_true", help="change nothing; exit 1 if a change is due")
        parser.add_argument("--end", help="slug of the first top-level section after the last numbered مسئلہ's discussion")
        parser.add_argument("--apply", action="store_true", help="write the changes (default: print them only)")

    def handle(self, slug, end, apply, check, **opts):
        if opts["all"]:
            if not check:
                raise CommandError("--all is for --check: correct one book at a time")
            due = [b.slug for b in Book.objects.order_by("slug") if self.correct(b.slug, None, apply=False)]
        elif slug:
            due = [slug] if self.correct(slug, end, apply=apply and not check) else []
        else:
            raise CommandError("give a book slug, or --all --check")
        if check and due:
            raise CommandError(f"outline corrections due in: {', '.join(due)} (run fix_outline <slug> to see them)")

    def correct(self, slug, end, apply) -> bool:
        """Print the corrections due in one book, write them if `apply`; True if any were due."""
        book = Book.objects.filter(slug=slug).first()
        if not book:
            raise CommandError(f"no book {slug!r}")
        rows = list(book.sections.order_by("order").select_related("parent").prefetch_related("blocks"))
        if end and not any(s.slug == end for s in rows):
            raise CommandError(f"--end {end!r} is not a section of {slug}")
        secs = [Sec(s.slug, s.title_ur, s.kind, s.parent.slug if s.parent else None,
                    [b.text_ur for b in s.blocks.order_by("order")]) for s in rows]

        to_toc = toc_continuations(secs)
        for s in secs:
            if s.slug in to_toc:
                s.kind = "toc"
        moves = new_parents(secs, end=end)

        by_slug = {s.slug: s for s in rows}
        for slug_ in to_toc:
            s = by_slug[slug_]
            self.stdout.write(f"kind   {slug_}  {s.kind} → toc   «{s.title_ur[:50]}»")
        for slug_, parent in moves.items():
            self.stdout.write(f"parent {slug_}  → {parent}   «{by_slug[slug_].title_ur[:50]}»")
        self.stdout.write(f"{len(to_toc)} kind change(s), {len(moves)} parent change(s)")
        if not (to_toc or moves):
            return False
        if not apply:
            self.stdout.write("dry run: nothing written (add --apply)")
            return True
        with transaction.atomic():
            for slug_ in to_toc:
                by_slug[slug_].kind = "toc"
                by_slug[slug_].save(update_fields=["kind"])
            for slug_, parent in moves.items():
                by_slug[slug_].parent = by_slug[parent]
                by_slug[slug_].save(update_fields=["parent"])
        self.stdout.write(self.style.SUCCESS("written"))
        return True
