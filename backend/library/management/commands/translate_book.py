"""AI-translate a book's blocks and section titles.

    translate_book <slug> --dry-run                 # what would be sent + rough cost, no API call
    translate_book <slug> --sections s010,s011      # synchronous, a few sections (quick check)
    translate_book <slug> --batch                   # whole book via Message Batches (half price, ≤24h)
    translate_book <slug> --collect <job-id>        # apply a finished batch's results

Credentials: ANTHROPIC_API_KEY (or `ant auth login`). Translations are stored with status
"machine" and labelled on the site until a reviewer approves them in the admin.
"""

import json

from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from library import translation as tr
from library.models import Book, TranslationJob


class Command(BaseCommand):
    help = "AI-translate a book (machine drafts for human review)."

    def add_arguments(self, parser):
        parser.add_argument("slug")
        parser.add_argument("--lang", default="en")
        parser.add_argument("--sections", help="Comma-separated section slugs (default: whole book).")
        parser.add_argument("--retranslate", action="store_true", help="Redo existing machine drafts too.")
        parser.add_argument("--dry-run", action="store_true", help="Show the plan and a rough cost; no API call.")
        parser.add_argument("--batch", action="store_true", help="Submit as a Message Batch (50%% price).")
        parser.add_argument("--collect", type=int, metavar="JOB_ID", help="Apply results of a submitted batch job.")
        parser.add_argument("--show-request", action="store_true", help="With --dry-run, print the first request.")

    def handle(self, slug, lang, sections, retranslate, dry_run, batch, collect, show_request, **opts):
        try:
            book = Book.objects.get(slug=slug)
        except Book.DoesNotExist:
            raise CommandError(f"No book '{slug}'.")
        if collect:
            return self.collect(book, collect)

        qs = book.sections.order_by("order")
        if sections:
            qs = qs.filter(slug__in=[s.strip() for s in sections.split(",")])
        specs, stats = tr.plan_requests(qs, lang, retranslate)
        system = tr.system_blocks(lang)
        est = tr.estimate_cost(specs, system, batch)
        self.stdout.write(f"{slug} → {lang}: {stats['blocks']} blocks, {stats['titles']} titles in {len(specs)} requests "
                          f"(Arabic عبارات excluded). Rough estimate: {est}")
        if stats["protected_stale"]:
            self.stdout.write(self.style.WARNING(
                f"{stats['protected_stale']} reviewed/approved translations are stale (Urdu changed) — re-check them in the admin."))
        if not specs:
            return self.stdout.write(self.style.SUCCESS("Nothing to translate."))
        if dry_run:
            if show_request:
                self.stdout.write(json.dumps(tr.request_params(specs[0], book.title_ur, lang, system),
                                             ensure_ascii=False, indent=2))
            return

        import anthropic  # imported here so the rest of the app never needs credentials
        client = anthropic.Anthropic()
        job = TranslationJob.objects.create(
            book=book, lang=lang, model=tr.MODEL, mode="batch" if batch else "sync",
            requests={s.custom_id: {"section_id": s.section_id, "title": s.title, "block_ids": [b["id"] for b in s.blocks]}
                      for s in specs},
        )
        if batch:
            return self.submit_batch(client, job, specs, book, lang, system)
        self.run_sync(client, job, specs, book, lang, system)

    # ── synchronous ──────────────────────────────────────────────────
    def run_sync(self, client, job, specs, book, lang, system):
        import anthropic
        totals = {"applied": 0, "missing": 0, "failed": 0, "input_tokens": 0, "output_tokens": 0, "cache_read": 0}
        for i, spec in enumerate(specs, 1):
            params = tr.request_params(spec, book.title_ur, lang, system)
            try:
                # Streaming avoids HTTP timeouts on long sections; server-side fallback answers a
                # rare safety-classifier refusal with another model instead of failing the section.
                with client.beta.messages.stream(
                    **params, betas=["server-side-fallback-2026-07-01"], fallbacks="default",
                ) as stream:
                    message = stream.get_final_message()
                counts = tr.apply_result(spec, tr.parse_message(message), lang, message.model)
                totals["applied"] += counts["applied"]
                totals["missing"] += counts["missing"]
                u = message.usage
                totals["input_tokens"] += u.input_tokens
                totals["output_tokens"] += u.output_tokens
                totals["cache_read"] += u.cache_read_input_tokens or 0
                self.stdout.write(f"  [{i}/{len(specs)}] {spec.custom_id}: {counts}")
            except (tr.TranslationError, json.JSONDecodeError) as e:
                totals["failed"] += 1
                self.stdout.write(self.style.WARNING(f"  [{i}/{len(specs)}] {spec.custom_id}: {e}"))
            except anthropic.RateLimitError:
                self.stdout.write(self.style.ERROR("Rate limited; stopping. Re-run to continue (done work is kept)."))
                break
            except anthropic.APIStatusError as e:
                totals["failed"] += 1
                self.stdout.write(self.style.WARNING(f"  [{i}/{len(specs)}] {spec.custom_id}: API {e.status_code} {e.message}"))
        job.state, job.summary, job.finished_at = "collected", totals, timezone.now()
        job.save()
        self.stdout.write(self.style.SUCCESS(f"Done: {totals}"))

    # ── batch ────────────────────────────────────────────────────────
    def submit_batch(self, client, job, specs, book, lang, system):
        from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
        from anthropic.types.messages.batch_create_params import Request

        requests = [
            Request(custom_id=s.custom_id,
                    params=MessageCreateParamsNonStreaming(**tr.request_params(s, book.title_ur, lang, system)))
            for s in specs
        ]
        batch = client.messages.batches.create(requests=requests)
        job.batch_id = batch.id
        job.save()
        self.stdout.write(self.style.SUCCESS(
            f"Submitted batch {batch.id} as job #{job.pk}. Most batches finish within an hour.\n"
            f"Then run: manage.py translate_book {book.slug} --collect {job.pk}"))

    def collect(self, book, job_id):
        import anthropic
        job = TranslationJob.objects.filter(pk=job_id, book=book, mode="batch").first()
        if not job or not job.batch_id:
            raise CommandError(f"No batch job #{job_id} for {book.slug}.")
        client = anthropic.Anthropic()
        batch = client.messages.batches.retrieve(job.batch_id)
        if batch.processing_status != "ended":
            c = batch.request_counts
            return self.stdout.write(f"Still processing: {c.processing} pending, {c.succeeded} done. Try again later.")
        totals = {"applied": 0, "missing": 0, "failed": 0, "input_tokens": 0, "output_tokens": 0}
        failed_ids = []
        for result in client.messages.batches.results(job.batch_id):
            if result.custom_id not in job.requests:
                continue
            if result.result.type != "succeeded":
                totals["failed"] += 1
                failed_ids.append(result.custom_id)
                continue
            message = result.result.message
            try:
                spec = tr.spec_from_job(job.requests, result.custom_id)
                counts = tr.apply_result(spec, tr.parse_message(message), job.lang, message.model)
                totals["applied"] += counts["applied"]
                totals["missing"] += counts["missing"]
                totals["input_tokens"] += message.usage.input_tokens
                totals["output_tokens"] += message.usage.output_tokens
            except (tr.TranslationError, json.JSONDecodeError) as e:
                totals["failed"] += 1
                failed_ids.append(result.custom_id)
                self.stdout.write(self.style.WARNING(f"  {result.custom_id}: {e}"))
        totals["failed_ids"] = failed_ids
        job.state, job.summary, job.finished_at = "collected", totals, timezone.now()
        job.save()
        self.stdout.write(self.style.SUCCESS(f"Applied: {totals}. Re-run translate_book to retry anything missing."))
