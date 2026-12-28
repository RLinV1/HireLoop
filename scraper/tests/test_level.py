from __future__ import annotations

import pytest

from workit_scraper.shortlist import level


@pytest.mark.parametrize("title", [
    "Junior Systems Architect",
    "Sales Manager Trainee",
    "2027 New Grad Product Manager",
    "Logistics Planning Analyst \u2013 Graduate Program",
    "HR Rotational Development Program Associate",
])
def test_a_title_naming_an_early_stage_is_new_grad(title):
    assert level(title) == "new_grad"
    assert level(title, "Requires 5+ years of experience.") == "new_grad"


@pytest.mark.parametrize("title", [
    "Senior Software Engineer",
    "Sr. Accountant",
    "Principal Scientist",
    "Staff Software Engineer",
    "Store Manager",
    "Warehouse Supervisor",
    "Software Engineer 2",
    "Patient Care Technician II /Float",
    "Registered Nurse 2 - Interventional Radiology",
    "Contact Center Voice Engineer - Mid Level",
    "Experienced Mechanic",
])
def test_a_title_naming_a_later_stage_is_experienced(title):
    assert level(title) == "experienced"


@pytest.mark.parametrize("title", [
    "Retail Sales Associate",
    "Staff Nurse",
    "Staff Accountant",
    "Product Manager",
    "Certified Nursing Assistant (CNA)- 2 East",
    "Dental Hygienist (RDH)- $2,500 Sign-on bonus!",
    "Clinical Pharmacist - Call Center (3:30pm - 12am EST)",
])
def test_a_title_stating_no_level_has_none(title):
    assert level(title) is None


@pytest.mark.parametrize(("description", "expected"), [
    ("Requires 5+ years of experience.", "experienced"),
    ("Requires 2 years of experience.", "experienced"),
    ("Requires 1+ years of experience.", "new_grad"),
    ("No experience required.", "new_grad"),
    ("We sell shoes.", None),
])
def test_the_description_decides_when_the_title_does_not(description, expected):
    assert level("Sales Associate", description) == expected


def test_years_already_read_from_the_page_decide_too():
    assert level("Sales Associate", "We sell shoes.", years=3) == "experienced"
    assert level("Sales Associate", None, years=0) == "new_grad"
