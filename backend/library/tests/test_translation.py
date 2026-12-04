"""Translation planning and result application, without calling the API."""

import json
from types import SimpleNamespace

import pytest

from library import translation as tr
from library.models import Block, Book, Section, Translation


@pytest.fixture
def section(db):
    book = Book.objects.create(slug="b", title_ur="کتاب")
    s = Section.objects.create(book=book, kind="issue", title_ur="رہن کی تفصیل", slug="s001", order=1)
    Block.objects.create(section=s, order=1, role="review", text_ur="رہن دو وجہوں سے ناجائز ہے۔")
    Block.objects.create(section=s, order=2, role="arabic", text_ur="<ar>قال الکاسانی</ar>")
    Block.objects.create(section=s, order=3, role="source", text_ur="> اقتباس")
    return s


def fake_message(payload, stop_reason="end_turn"):
    return SimpleNamespace(stop_reason=stop_reason, stop_details=None,
                           content=[SimpleNamespace(type="text", text=json.dumps(payload))])


def test_plan_skips_arabic_and_includes_title(section):
    specs, stats = tr.plan_requests(Section.objects.all(), "en")
    assert len(specs) == 1 and specs[0].title == "رہن کی تفصیل"
    assert [b["role"] for b in specs[0].blocks] == ["review", "source"]
    assert stats == {"blocks": 2, "titles": 1, "protected_stale": 0}


def test_apply_stores_machine_drafts_and_ignores_foreign_ids(section):
    spec = tr.plan_requests(Section.objects.all(), "en")[0][0]
    ids = [b["id"] for b in spec.blocks]
    counts = tr.apply_result(spec, tr.parse_message(fake_message({
        "title": "Details of pledge",
        "blocks": [{"id": ids[0], "text": "Pledge is impermissible for two reasons."}, {"id": 999999, "text": "x"}],
    })), "en", "claude-opus-5-5")
    assert counts["applied"] == 1 and counts["missing"] == 1 and counts["unexpected"] == 1
    t = Translation.objects.get(block_id=ids[0], lang="en")
    assert t.status == "machine" and not t.is_stale
    assert Translation.objects.get(section=section, lang="en").text == "Details of pledge"


def test_reviewed_translation_is_never_overwritten_and_stale_is_reported(section):
    block = section.blocks.get(order=1)
    Translation.objects.create(block=block, lang="en", text="Human text", status="approved", source_hash=block.source_hash)
    Translation.objects.create(section=section, lang="en", text="Title", status="approved")
    specs, stats = tr.plan_requests(Section.objects.all(), "en")
    assert [b["role"] for b in specs[0].blocks] == ["source"]  # approved one not re-sent
    block.text_ur = "رہن دو وجہوں سے ناجائز ہے، تفصیل یہ ہے۔"
    block.save()
    specs, stats = tr.plan_requests(Section.objects.all(), "en")
    assert stats["protected_stale"] == 1
    assert Translation.objects.get(block=block, lang="en").text == "Human text"


def test_stale_machine_draft_is_retranslated(section):
    block = section.blocks.get(order=1)
    Translation.objects.create(block=block, lang="en", text="old", status="machine", source_hash="0000")
    specs, _ = tr.plan_requests(Section.objects.all(), "en")
    assert block.id in [b["id"] for b in specs[0].blocks]


def test_refusal_and_truncation_are_errors():
    with pytest.raises(tr.TranslationError):
        tr.parse_message(fake_message({}, stop_reason="refusal"))
    with pytest.raises(tr.TranslationError):
        tr.parse_message(fake_message({}, stop_reason="max_tokens"))


def test_long_section_is_split_at_block_boundaries(db):
    book = Book.objects.create(slug="long", title_ur="ک")
    s = Section.objects.create(book=book, kind="issue", title_ur="ط", slug="s1", order=1)
    for i in range(5):
        Block.objects.create(section=s, order=i, role="review", text_ur="ا" * 4000)
    specs, _ = tr.plan_requests(Section.objects.filter(pk=s.pk), "en")
    assert [len(x.blocks) for x in specs] == [2, 2, 1]
    assert specs[0].title == "ط" and specs[1].title is None
