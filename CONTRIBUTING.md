# Contributing and development

How the site is built, run and edited. For what the project is and whom it is for, see the [README](README.md).

A reading website with the quoted text first, then the review in a second voice, plus translation,
search and an admin panel for every piece of content.

| Part | Stack | Hosting (target: $0/month) |
|---|---|---|
| `backend/` | Django 6 + Django Ninja + PostgreSQL | Google Cloud Run + Neon |
| `web/` | Next.js 16 static export + Tailwind 4 + Pagefind | Cloudflare Workers (static assets) |
| `tools/` | Book extraction helpers | local |

Book content (scans, page transcriptions, PDFs) lives in `books/` and `source/` on local disk only and
is **never committed** (see `.gitignore`).

## Run locally with Docker (whole stack)

Ports are deliberately uncommon so they never clash with other local projects. All bind to
127.0.0.1; change them in a root `.env` (see `.env.example`).

| Service | URL |
|---|---|
| Site (static build) | http://localhost:13010 (→ /ur/, /en/, /ar/) |
| API / admin | http://localhost:18010/api/books · http://localhost:18010/admin/ |
| PostgreSQL | `localhost:15433` (user/db `ibr`, password `ibr-local-dev`) |

```bash
docker compose up -d --build               # db → api (runs migrations) → web (builds site, ~3 min, then serves)
docker compose exec api uv run --no-dev python manage.py createsuperuser
docker compose exec api uv run --no-dev python manage.py import_book ijara-bunukiya   # any manage.py command
docker compose restart web                 # rebuild the static site after editing content
docker compose logs -f web                 # watch the site build
docker compose down                        # stop (data stays in the ibr_pgdata volume)
```

`books/` is mounted into the API container at `/books`. Set `ANTHROPIC_API_KEY` in the root `.env`
to translate from inside the container.

## Run locally without Docker (except the database)

```bash
docker compose up -d db                    # PostgreSQL on :15433

cd backend
cp .env.example .env                       # then set DJANGO_SECRET_KEY; add API_INCLUDE_DRAFTS=1 to preview drafts
uv sync
uv run python manage.py migrate
uv run python manage.py seed_books         # authors + the three books
uv run python manage.py import_book ijara-bunukiya        # pages from books/<slug>/pages
uv run python manage.py build_structure ijara-bunukiya    # draft sections + role-tagged blocks
uv run python manage.py createsuperuser
uv run python manage.py runserver 127.0.0.1:8010         # admin: http://127.0.0.1:8010/admin/
uv run pytest

cd ../web
npm install
npm run build                              # static site in out/ + search index
npm run preview                            # http://localhost:3010
```

## Editorial workflow

1. **Proofread** — Admin → Books → *Continue at p.N* opens the proofreading desk (scan beside text).
   Checklist: `docs/PROOFREADING.md`.
2. **Structure** — `build_structure <slug>` turns pages into sections and blocks (quote / review /
   Arabic / reference). Editors confirm roles in Admin → Sections. It refuses to overwrite once a
   section has left draft status.
   **Outline from the book's own numbering:** `fix_outline <slug>` prints the nesting the book's
   numbers imply («(۱)»…«(۱۲)» مسائل take the headings up to the next one; points continuing a
   parent's numbering join it; an appendix title page takes what follows it; a headed contents page is
   contents). It changes only `kind` and `parent`, so it is safe on published books and keeps
   translations; it writes only with `--apply`. Where the last مسئلہ's discussion ends is an editor's
   call: `--end <slug>` (the main book: `--end s124`). The deploy warns when a book is due a correction
   (`fix_outline --all --check`).
3. **Publish** — mark sections *Published*; the site build includes only published sections
   (unless `API_INCLUDE_DRAFTS=1`).
4. **Translate** (needs `ANTHROPIC_API_KEY` or `ant auth login`; model `claude-opus-5-5`):
   ```bash
   uv run python manage.py seed_glossary                               # once; confirm terms in Admin → Glossary terms
   uv run python manage.py translate_book ijara-bunukiya --dry-run     # plan + rough cost, no API call
   uv run python manage.py translate_book ijara-bunukiya --sections s009,s010   # small sync run to check quality
   uv run python manage.py translate_book ijara-bunukiya --batch       # whole book, half price
   uv run python manage.py translate_book ijara-bunukiya --collect <job-id>     # apply results (usually < 1 h)
   ```
   Arabic عبارات are never machine-translated. Reviewers use Admin → Translations (original beside
   translation, filters for status/stale, "Mark reviewed" / "Approve"). Reviewed and approved
   translations are never overwritten; if the Urdu is corrected later they show as *stale*.

   **Without an API key** — translate page files in a Claude Code session with the prompt in
   `docs/TRANSLATION_AND_WORD_PROMPT.md` (writes `books/<slug>/pages/en|ar/p-NNN.md`, paragraph for
   paragraph; the same prompt builds the page-locked Urdu Word file). Then:
   ```bash
   python tools/check_translations.py ijara-bunukiya                     # alignment check, no DB
   uv run python manage.py import_page_translations ijara-bunukiya --lang en --dry-run
   uv run python manage.py import_page_translations ijara-bunukiya --lang ar
   ```
5. **Publish files and translations** — `import_page_translations <slug> --lang en|ar` loads the page
   translations (text + translated reference lines); `publish_book_files <slug>` registers the Word/PDF
   files in `books/<slug>/deliver/` as downloads (copied to `web/public/files/`, git-ignored; files over
   25 MiB must go to R2: `--base-url`).
   **Which database:** `manage.py` uses `DATABASE_URL` from `backend/.env`, which points at the local Docker
   Postgres. The live site is built from Neon (the string in the root `.env.local`, also the repository
   secret `NEON_DATABASE_URL`). To import into production, export it first:
   `export DATABASE_URL="$(grep '^DATABASE_URL=' .env.local | cut -d= -f2-)"`.
   **Downloads:** the deploy builds from git, and `web/public/files/` is git-ignored, so files published
   without `--base-url` work locally only. For the live site, upload them to a file host (e.g. R2) and run
   `publish_book_files <slug> --base-url …` against Neon.
6. **Rebuild the site** — `npm run build` (in production `.github/workflows/deploy.yml` rebuilds and deploys on every merge to `main`).

Plan and architecture: `docs/PLAN.md` (kept locally, not in the repository).
