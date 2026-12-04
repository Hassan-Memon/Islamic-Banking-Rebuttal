"""The public API tells the site which languages a book has and which files it offers."""

import pytest
from django.test import Client

from library.models import Block, Book, BookFile, Section, Status, Translation


@pytest.fixture
def book(db):
    b = Book.objects.create(slug="b", title_ur="کتاب", title_en="Book", title_ar="كتاب", status=Status.PUBLISHED)
    s = Section.objects.create(book=b, kind="issue", title_ur="عنوان", slug="s001", order=1, status=Status.PUBLISHED)
    blk = Block.objects.create(section=s, order=1, role="review", text_ur="متن")
    Translation.objects.create(block=blk, lang="en", text="Text", source_hash=blk.source_hash)
    BookFile.objects.create(book=b, lang="ur", kind="pdf", url="/files/b/b-ur.pdf", size_bytes=10)
    BookFile.objects.create(book=b, lang="en", kind="docx", url="/files/b/b-en.docx", published=False)
    return b


def test_languages_and_published_files(book):
    data = Client().get("/api/books").json()
    assert data[0]["languages"] == ["ur", "en"]
    assert data[0]["title_ar"] == "كتاب"
    assert [(f["lang"], f["kind"]) for f in data[0]["files"]] == [("ur", "pdf")]


def test_export_carries_translations(book):
    data = Client().get("/api/books/b/export").json()
    block = data["sections"][0]["blocks"][0]
    assert block["translations"] == [{"lang": "en", "text": "Text", "cite": "", "status": "machine", "stale": False}]
