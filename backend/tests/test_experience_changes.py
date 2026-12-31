import datetime
import uuid

import pytest

from app.services.experience_changes import Held, HeldEntry, HeldSkill, changes
from tests import test_bank_import
from tests.test_bank_import import RESUME_TEXT

student = test_bank_import.student
upload = test_bank_import.upload

OLD, NEW, OTHER = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
FIELDS = ("title", "organization", "location", "dates", "degree", "field_of_study", "gpa", "coursework", "honors",
          "tools", "issuer", "link")


def entry(owner, title="SWE Intern", organization="Acme", *, start="2026-06-01", bullets=("Built a tool",), day=1, **fields):
    return HeldEntry(
        id=uuid.uuid4(), owner=owner, section="experience", section_name=None, start=start,
        created=datetime.datetime(2026, 12, day, tzinfo=datetime.UTC),
        fields=dict.fromkeys(FIELDS, "") | {"title": title, "organization": organization, "dates": start} | fields,
        bullets=list(bullets))


def added(before, *new, skills=()):
    """A plain upload: what was there stays."""
    after = Held([*before.entries, *new], [*before.skills, *skills])
    return changes(before, after, NEW, None)


def replaced(old, *new):
    """A newer file on the same upload: its old entries go."""
    return changes(Held(old, []), Held(list(new), []), NEW, None)


def kinds(result):
    return [(c.kind, c.title) for c in result.entries]


def test_the_same_entries_again_change_nothing():
    result = added(Held([entry(OLD)], [HeldSkill(uuid.uuid4(), OLD, "Python")]), entry(NEW),
                   skills=[HeldSkill(uuid.uuid4(), NEW, "python")])
    assert result.model_dump() == {"entries": [], "skills_added": [], "skills_removed": []}


def test_bullets_in_another_order_change_nothing():
    assert kinds(replaced([entry(NEW, bullets=["One thing", "Two things"])],
                          entry(NEW, bullets=["Two things", "One thing"]))) == []


def test_an_updated_entry_says_each_field_and_bullet_before_and_after():
    before = entry(OLD, location="Boston, MA", bullets=["Built a tool for 10 people", "Wrote tests", "Fixed bugs daily"])
    now = entry(NEW, location="Remote", bullets=["Built a tool for 90 people", "Wrote tests", "Led a launch"])
    result = added(Held([before], []), now)
    assert kinds(result) == [("updated", "SWE Intern")]
    change = result.entries[0]
    assert [(f.field, f.before, f.after) for f in change.fields] == [("location", "Boston, MA", "Remote")]
    assert [(b.before, b.after) for b in change.bullets] == [
        ("Built a tool for 10 people", "Built a tool for 90 people"),
        (None, "Led a launch"),
        ("Fixed bugs daily", None),
    ]
    assert change.kept is True


def test_a_plain_upload_never_says_an_entry_it_lacks_was_removed():
    assert kinds(added(Held([entry(OLD), entry(OLD, "Tutor")], []), entry(NEW))) == []


def test_a_newer_file_says_what_it_added_and_removed():
    result = replaced([entry(NEW), entry(NEW, "Tutor", "School")], entry(NEW), entry(NEW, "Barista", "Cafe"))
    assert kinds(result) == [("added", "Barista"), ("removed", "Tutor")]


def test_a_new_title_for_the_same_job_is_an_update():
    result = replaced([entry(NEW, "SWE Intern")], entry(NEW, "Software Engineer Intern"))
    assert [(f.field, f.before, f.after) for f in result.entries[0].fields] == [
        ("title", "SWE Intern", "Software Engineer Intern")]
    assert result.entries[0].kept is False


def test_a_second_stint_at_one_company_is_an_addition():
    first, third = entry(OLD), entry(OTHER)
    result = added(Held([first, third], []), entry(NEW), entry(NEW, start="2027-06-01"))
    assert kinds(result) == [("added", "SWE Intern")]


def test_a_newer_file_is_compared_with_the_file_it_replaces():
    mine, others = entry(NEW, bullets=["Old words"]), entry(OTHER, bullets=["Fresh start here"])
    now = entry(NEW, bullets=["Fresh start here"])
    result = changes(Held([mine, others], []), Held([others, now], []), NEW, OTHER)
    assert kinds(result) == [("updated", "SWE Intern")]


def test_the_primary_resumes_copy_is_the_one_compared():
    result = changes(
        before := Held([entry(OTHER, location="Austin"), entry(OLD, location="Boston")], []),
        Held([*before.entries, entry(NEW, location="Remote")], []), NEW, OLD)
    assert [f.before for f in result.entries[0].fields] == ["Boston"]


def test_without_a_primary_copy_the_newest_copy_is_the_one_compared():
    result = added(
        Held([entry(None, location="Austin"), entry(OLD, location="Boston", day=9)], []), entry(NEW, location="Remote"))
    assert [f.before for f in result.entries[0].fields] == ["Boston"]


def test_skills_a_newer_file_adds_and_drops():
    ids = [uuid.uuid4() for _ in range(4)]
    result = changes(
        Held([], [HeldSkill(ids[0], NEW, "Python"), HeldSkill(ids[1], NEW, "Java")]),
        Held([], [HeldSkill(ids[2], NEW, "python"), HeldSkill(ids[3], NEW, "Go")]), NEW, None)
    assert (result.skills_added, result.skills_removed) == (["Go"], ["Java"])


NEWER = RESUME_TEXT.replace("by 20%", "by 35%").replace("Portland, OR", "Seattle, WA").replace("MATLAB", "Python")


async def _changes(upload, student, words, **how):
    client, applicant_id, _ = student
    res = await upload(client, applicant_id, words, **how)
    assert res.status_code == 200, res.text
    return res.json()["id"], res.json()["bank"]["changes"]


@pytest.mark.anyio
async def test_an_upload_answers_what_changed(student, upload):
    _, first = await _changes(upload, student, RESUME_TEXT)
    assert {c["kind"] for c in first["entries"]} == {"added"}
    assert set(first["skills_added"]) == {"SolidWorks", "MATLAB"}

    _, second = await _changes(upload, student, NEWER)
    assert [(c["kind"], c["title"], c["kept"]) for c in second["entries"]] == [
        ("updated", "Mechanical Engineering Intern", True)]
    change = second["entries"][0]
    assert change["fields"] == [{"field": "location", "before": "Portland, OR", "after": "Seattle, WA"}]
    assert [(b["before"][-3:], b["after"][-3:]) for b in change["bullets"]] == [("20%", "35%")]
    assert (second["skills_added"], second["skills_removed"]) == (["Python"], [])


@pytest.mark.anyio
async def test_a_confirmed_preview_and_a_newer_file_answer_what_changed(student, upload):
    await _changes(upload, student, RESUME_TEXT)
    confirmed, changed = await _changes(upload, student, NEWER, replace_matching=True)
    assert [(c["kind"], c["kept"]) for c in changed["entries"]] == [("updated", False)]

    _, changed = await _changes(upload, student, NEWER[: NEWER.index("Projects")], replacing=confirmed)
    assert {c["kind"] for c in changed["entries"]} == {"removed"}
    assert "Budget Buddy" in {c["title"] for c in changed["entries"]}
    assert set(changed["skills_removed"]) == {"SolidWorks", "Python"}


@pytest.mark.anyio
async def test_a_new_layout_of_the_same_words_changes_nothing(student, upload):
    first, _ = await _changes(upload, student, RESUME_TEXT)
    _, again = await _changes(upload, student, RESUME_TEXT, replacing=first)
    assert again == {"entries": [], "skills_added": [], "skills_removed": []}
