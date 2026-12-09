# Work log, live setup and how-to

What has been built and deployed so far, where everything runs, and how to repeat each step.
Passwords and connection strings are never written here: they live in `.env.local` (git-ignored)
and in each host's secret settings.

---

## 1. What is live

| Part | Address | Host | Plan |
|---|---|---|---|
| Reading site (ur / en / ar) | https://ghair-soodi-bankari.hassan-memon.workers.dev/ur/ | Cloudflare (static assets) | free |
| Admin + API (Django) | https://hassanusman-ibr-admin.hf.space/admin/ | Hugging Face Space `HassanUsman/ibr-admin` | free (ZeroGPU) |
| Database (Postgres) | Neon project `crimson-rain-31914133`, region Singapore | Neon | free |
| Code | github.com/Hassan-Memon/Islamic-Banking-Rebuttal (private); PR #1 merged 2026-12-05, later work on branch `redesign/reading-modes` | GitHub | — |

Nothing needs a card. Local development stack (Docker): site http://localhost:13010/ur/,
admin http://localhost:18010/admin/, Postgres on port 15433.

---

## 2. Website redesign (2026-12-05 → 12-07)

**Site name:** «غیر سودی بینکاری» ایک منصفانہ علمی جائزہ (en: “Non-Interest Banking”: A Fair
Scholarly Review; ar: «المصرفية غير الربوية»: دراسة علمية منصفة), set in `web/lib/i18n.ts`.

**Three reading modes** — each book is read in the layout that suits it
(`Book.reading_mode`; `Section.template` is a layout hint read from the book's own headings by
`backend/library/templates_tagging.py`, run with `manage.py tag_templates`):

| Mode | Book | Layout |
|---|---|---|
| review | منصفانہ جائزہ | two voices: اقتباس (slate) then جائزہ (green) |
| primer | چار مسائل | learning path of 8 stages (`web/lib/stages.ts`) with reading progress; each وجہ page shows the four madhabs side by side and its «حرمت کا عنصر» box |
| dossier | اجارہ بنوکیہ | each contract with its صورت and numbered خلافِ شرع امور; an امور strip on every part |

**Also built**
- Colours rebuilt (OKLCH): light, **sepia** (new) and dark themes; labelled chips for section types.
- Index pages: `/masail/` (issues) and `/istilahat/` (terms).
- Search grouped by book with filter chips; `/` or Ctrl+K opens it.
- **Continuous reading:** the next section loads as you scroll; address bar, title and فہرست highlight follow.
- **Urdu letter forms:** text typed with Arabic letters (نه، كا) is shown in Urdu forms (نہ، کا) at display time; the stored text is unchanged.
- Fonts: Jameel Noori Nastaleeq (text) and Kasheeda (headings), subset to the glyphs used (`npm run fonts`).
- Speed and SEO: smaller pages, no mass prefetching, reserved layout space (CLS 0), share image per book and language (`npm run og`).
- Checks: `npm run test:e2e` (10 browser tests, all pass), `npm run lighthouse`, 30 backend tests.

## 3. Admin: fixing mixed-up quotes

The owner reported Mufti Taqi صاحب's عبارات showing as جواب. Cause: a quoted passage after
«… فرماتے ہیں:» was not marked as a quote in the transcription.

- Admin → **Blocks** → filter **«Possible unmarked quote»** lists 74 suspects
  (جائزہ 22, چار مسائل 20, اجارہ 32). Tick the real quotes → action **«Mark as اقتباس»**
  (or «Mark as جائزہ»).
- Every role or text edit is also written into the page text (`backend/library/page_sync.py`),
  so a structure rebuild keeps it.
- **Never run `build_structure` on اجارہ بنوکیہ** to apply a fix: it deletes blocks *and their
  English/Arabic translations*.
- Status: the 74 suspects are flagged, **not yet reviewed**.

---

## 4. Deployment (2026-12-08)

### Database — Neon
- Created with `neon init` (org `org-polished-tooth-96986116`, Singapore). Connection strings were
  written to `.env.local` (git-ignored); `neon init` also added `neon.ts`, `package.json` and
  `package-lock.json` at the repo root (not committed, not needed by the Python backend).
- The full local database (books, structure, translations, admin user) was copied with
  `pg_dump` from the Docker Postgres and loaded into Neon.

### Reading site — Cloudflare
- Config: `web/wrangler.jsonc` (static assets from `web/out`, 404 page, trailing slashes).
- Build and deploy (from `web/`, with the local API running):
  ```
  NEXT_PUBLIC_SITE_URL=https://ghair-soodi-bankari.hassan-memon.workers.dev IBR_API_URL=http://127.0.0.1:18010/api npm run build
  npx wrangler deploy
  ```
- Note: newer Wrangler tries to convert Next.js projects to a server app (OpenNext) when using
  `pages project create`; we deploy as plain static files instead.

- **Automatic (CI/CD, 2026-12-09):** merging a PR into `main` runs `.github/workflows/deploy.yml`:
  it starts the Django API inside the GitHub runner against Neon (read-only, no migrations), builds
  the site and deploys it with Wrangler. Also runs by hand (Actions → Deploy site → Run workflow)
  and on a `repository_dispatch` event `content-updated` (for a rebuild after admin edits).
  Needs repository secrets `NEON_DATABASE_URL`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`;
  variable `SITE_INCLUDE_DRAFTS` (default `1`, set `0` once the books are published).
  From then on the site is built from **Neon**, not the local database: make content edits in the
  live admin. `.github/workflows/checks.yml` runs backend tests and web type check + lint on every PR.

### Admin — Hugging Face Space
- Google Cloud Run (the original plan) needs a billing account with a $50 card hold, and Render
  and Hugging Face Docker Spaces now need a card too, so the admin runs on a free **Gradio**
  Space with ZeroGPU hardware.
- ZeroGPU only starts a Gradio app with one `@spaces.GPU` function. `deploy/hf-space/app.py`
  launches a one-line Gradio page (SSR off) and hands `/admin`, `/api` and `/static` to Django
  in the same server. Files: `deploy/hf-space/` (app.py, README.md with the Space settings,
  requirements.txt, NOTES.md).
- Space secrets: `DATABASE_URL` (Neon, pasted by the owner), `DJANGO_SECRET_KEY`.
  Variables: `DJANGO_ALLOWED_HOSTS=.hf.space`, `DJANGO_CSRF_TRUSTED_ORIGINS=https://*.hf.space`,
  `API_INCLUDE_DRAFTS=0`, `DJANGO_DEBUG=0`, `SITE_ORIGIN` = the Cloudflare address.
- To update the admin: copy `backend/` (via `git archive`) plus the three files in
  `deploy/hf-space/` into the Space and upload (`hf upload` or the `huggingface_hub` API).
- After long idle time the first visit takes a minute or two to wake up.
- `render.yaml` (Render blueprint) is kept in the repo in case a card-backed host is used later;
  `backend/Dockerfile` remains the Cloud Run / Docker build.

### Security notes
- Zod is not needed: the site has no forms and reads only our own API at build time; the API
  validates input/output with django-ninja (Pydantic).
- The public API returns only published content while `API_INCLUDE_DRAFTS=0`.
- Friends get **staff accounts with edit rights on blocks and pages only** (not superusers);
  every change is kept in history (django-simple-history) and can be undone. Per-book limits
  would need extra code.

---

## 5. Open items

1. Review the 74 suspect quotes in the admin.
2. Create friends' edit-only accounts (names and emails needed).
3. Publish the books (switch from draft) — the live API lists no books until then, so the public
   site is still rebuilt from the local database.
4. Automatic site rebuild after admin edits: the deploy workflow accepts `repository_dispatch` `content-updated`; the admin still needs a «Publish site» button that sends it.
5. Check the چار مسائل stage and part titles (`web/lib/stages.ts`: STAGES, PARTS — «تمہیدی مباحث» is our label); decide on a diagram of the اجارہ «صورت».
6. Merge the PR of the work after PR #1 (deployment configs, quote labels by reference, چار مسائل one مسئلہ per page).
7. Measure the real speed score with PageSpeed Insights on the live site.
8. Later: a domain name; English/Arabic translation of the other books; lessons.
