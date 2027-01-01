import pytest

from workit_scraper.shortlist import Tag, classify, classify_with_description, level, may_keep


def test_graduates_is_a_new_grad_title():
    assert classify("Software Engineer - December 2026 Graduates")[0] is Tag.NEW_GRAD


LEVEL_ONE = [
    "Full Stack Software Engineer I, Marketplace",
    "Software Engineer I  ",
    "Information Assurance & Compliance Specialist I",
    "Software Engineer 1",
]


@pytest.mark.parametrize("title", LEVEL_ONE)
@pytest.mark.parametrize("says", ["You will build our website.", "0-1 years of experience."])
def test_a_level_one_title_is_entry_level(title, says):
    assert classify_with_description(title, says)[0] is Tag.NEW_GRAD
    assert may_keep(title, says)
    assert level(title, says) == "new_grad"


@pytest.mark.parametrize("title", LEVEL_ONE)
def test_a_level_one_title_that_asks_for_years_is_not(title):
    says = "You have 3+ years of experience in the field."
    assert classify_with_description(title, says) == ()
    assert not may_keep(title, says)
    assert level(title, says) == "experienced"


@pytest.mark.parametrize(
    "title",
    [
        "Software Engineer II",
        "Software Engineer",
        "Senior Software Engineer I",
        "Engineering Manager I",
        "Software Engineer, Region 1",
        "Artificial Intelligence (A I) Engineer",
    ],
)
def test_other_titles_still_need_the_description_to_say_so(title):
    assert classify_with_description(title, "You will build our website.") == ()
