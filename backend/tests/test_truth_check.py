"""The truth check (app/auto_apply/truth.py, KAN-748), as a pure function:
the claims in an answer that none of the student's sources hold. The
connector's tests (test_connector_review.py) show the flag in the tab."""

import time
from types import SimpleNamespace

import pytest

from app.auto_apply.truth import reason, unsupported
from app.auto_apply.written import bank_facts
from app.services.bank import Bank

# One text per bank entry, its heading naming the role or project (as written._own_facts gives them).
OWN = (
    ("## Software Intern, Hitachi Rail\nJune 2025 – August 2025\n"
     "Built a dispatch dashboard in Python and FastAPI for train dispatchers\nCut page load time by 30%"),
    "## IEEE Stony Brook Micromouse\nWrote the maze solver in C++",
)
POSTING = ("Acme", "Acme builds payments software. You will deploy services to production on Kubernetes.",
           "Why do you want to work at Acme?")
CLEAN = ("At Hitachi Rail in summer 2025 I built a dispatch dashboard in Python and FastAPI, and I cut page load "
         "time by 30%. I want to build fast payments software at Acme on Kubernetes.")


def _found(answer: str) -> list[tuple[str, str]]:
    return [(c.kind, c.text) for c in unsupported(answer, OWN, POSTING)]


def _found_in(answer: str, own: tuple[str, ...]) -> list[tuple[str, str]]:
    return [(c.kind, c.text) for c in unsupported(answer, own, POSTING)]


def test_a_clean_answer_has_no_claims():
    assert unsupported(CLEAN, OWN, POSTING) == []


def test_a_made_up_number_and_a_made_up_outcome_are_named_with_their_sentence():
    answer = "At Hitachi Rail I built a dispatch dashboard. I wrote 40 tests for it, and it went into use in 2025."

    claims = unsupported(answer, OWN, POSTING)

    assert [(c.kind, c.text) for c in claims] == [("number", "40"), ("outcome", "went into use")]
    assert {c.sentence for c in claims} == {"I wrote 40 tests for it, and it went into use in 2025."}
    assert reason(claims) == ('Not in your experience or the posting: "40" (a number); "went into use" (an outcome). '
                              "Make sure each one is true before you submit.")


def test_a_tool_or_employer_no_source_names_is_a_claim():
    assert _found("At Hitachi Rail I also used Kafka and PyTorch with CUDA.") == [
        ("name", "Kafka"), ("name", "PyTorch"), ("name", "CUDA")]
    assert _found("My work at Stripe taught me to test.") == [("name", "Stripe")]
    # Names the sources hold, in any case and side by side, are not.
    assert _found("I raced with IEEE Stony Brook Micromouse and wrote python at hitachi rail.") == []


def test_a_month_or_season_outside_the_sources_dates_is_a_claim():
    assert _found("I joined Hitachi Rail in July 2025.") == []
    assert _found("I joined Hitachi Rail in fall 2025.") == [("date", "fall 2025")]


def test_an_outcome_counts_only_when_the_student_gave_it_not_the_posting():
    # The posting says "deploy" and "production"; the student never did.
    assert _found("I deployed the dashboard to production.") == [("outcome", "deployed")]
    assert unsupported("At Hitachi Rail I deployed the dashboard.",
                       (OWN[0] + "\nDeployed the dashboard to every control center", OWN[1])) == []


def test_an_outcome_stands_only_on_a_fact_about_the_same_project():
    # KAN-750: Micromouse's facts say "deployed"; Hitachi Rail's never do.
    own = (OWN[0], OWN[1] + "\nDeployed the solver on the competition mouse")
    assert _found_in("At Hitachi Rail I built a dispatch dashboard, and it went into use.", own) == [
        ("outcome", "went into use")]
    # The project may be named in the sentence before; "it" is the dashboard.
    assert _found_in("At Hitachi Rail I built a dispatch dashboard. It went into use.", own) == [
        ("outcome", "went into use")]
    assert _found_in("For Micromouse I wrote the maze solver in C++. It went into use at every race.", own) == []
    # A fact in the student's own words that names the project counts as about it.
    assert _found_in("At Hitachi Rail I built a dispatch dashboard, and it went into use.",
                     (*own, "My Hitachi Rail dashboard went into daily use.")) == []


def test_an_outcome_whose_project_no_sentence_tells_is_a_claim():
    own = (OWN[0] + "\nDeployed the dashboard to every control center", OWN[1])
    assert _found_in("I deployed the dashboard.", own) == [("outcome", "deployed")]


def test_a_name_that_opens_a_sentence_is_a_claim_unless_it_is_a_plain_word():
    assert _found("Stripe hired me to build dashboards.") == [("name", "Stripe")]
    assert _found("Hitachi Rail hired me to build a dispatch dashboard.") == []
    assert _found("Building tools is fun. Recently I learned C++. Teamwork matters to me, and teamwork wins.") == []


def test_a_short_answer_has_no_name_claim():
    assert _found("Yes") == []
    assert _found("Chicago") == []
    assert _found("Remote, please.") == []


def test_everyday_capitals_and_sentence_openers_are_no_claim():
    assert _found("Building tools in Python is what I like. In English and in AI, I read a lot on Monday.") == []


def test_everyday_uses_of_outcome_words_are_no_claim():
    assert _found("I won't forget that summer, and I never cut corners.") == []


def test_the_bank_gives_each_entry_its_own_heading_so_an_outcome_stays_with_its_entry():
    def entry(title, organization, *bullets):
        row = SimpleNamespace(**dict.fromkeys(
            ("location", "degree", "field_of_study", "gpa", "gpa_scale", "honors", "issuer", "coursework", "tools",
             "start_month", "end_month", "award_date")), title=title, organization=organization)
        return SimpleNamespace(row=row, bullets=[SimpleNamespace(text=b) for b in bullets])

    bank = Bank(entries=[entry("Software Intern", "Hitachi Rail", "Built a dispatch dashboard"),
                         entry("Captain", "Micromouse", "Deployed the maze solver on our mouse")], skills=[])
    own = bank_facts(bank)

    assert own[0].startswith("## Software Intern, Hitachi Rail\n")
    assert _found_in("At Hitachi Rail my dashboard went into use.", own) == [("outcome", "went into use")]
    assert _found_in("As Micromouse captain I deployed the maze solver.", own) == []


def test_a_tool_two_projects_share_tells_neither_project():
    own = ("## Software Intern, Hitachi Rail\nBuilt a depot tracker in Python",
           "## HireLoop\nDeployed the Python API to production")
    assert _found_in("I used Python for the depot tracker, and it went into use.", own) == [
        ("outcome", "went into use")]


def test_an_outcome_stands_on_a_whole_bullet_its_project_gives():
    # Astranis, 2026-11-26: "merged" sits late in the Hitachi Rail bullet, and the C++ in Micromouse's heading
    # (in brackets, with its dates) must not pull the sentence over to Micromouse.
    own = ("# Story bank: Test Person\n"
           "## Hitachi Rail: Software Intern (Jun-Aug 2026)\n"
           "- Extended the C++ DCC Server to protocol v3. Read network logs to confirm v1 still worked. "
           "Reviewed by his managers and two engineers, merged, not yet deployed.\n"
           "## Micromouse (IEEE, 2024-present; C/C++, Raspberry Pi Pico)\n- Wrote the maze solver.")
    answer = ("At Hitachi Rail I extended the C++ server that relays dispatch messages. "
              "It merged after review by my managers and two engineers.")
    assert _found_in(answer, (own,)) == []
    # A name only one project's bullets give tells that project.
    assert _found_in("I extended the DCC Server to protocol v3. It merged after review.", (own,)) == []
    assert _found_in("For Micromouse I wrote the maze solver. It merged after review.", (own,)) == [
        ("outcome", "merged")]


def test_the_plans_story_tells_the_project_when_no_sentence_names_one():
    own = ("## Software Intern, Hitachi Rail\nBuilt a depot tracker that went into use at every depot",
           "## HireLoop\nBuilt the job search")
    answer = "I built a depot tracker. It went into use."
    assert _found_in(answer, own) == [("outcome", "went into use")]
    assert unsupported(answer, own, POSTING, story="Built a depot tracker that went into use at every depot") == []
    assert unsupported(answer, own, POSTING, story="## HireLoop") != []


def test_a_short_reply_that_opens_with_a_plain_word_has_no_name_claim():
    for reply in ("Sure, happy to relocate anywhere.", "Happy to relocate for this.", "Excited to apply here.",
                  "Either location works for me.", "Referral from a friend."):
        assert _found(reply) == [], reply


def test_a_plain_noun_opening_a_sentence_is_no_name():
    assert _found("Small robots that sort marbles.") == []
    assert _found("Google taught me to test, and Stripe hired me.") == [("name", "Google"), ("name", "Stripe")]


def _numbers_in(answer: str, own: str) -> list[str]:
    return [c.text for c in unsupported(answer, own, spelled=True) if c.kind == "number"]


def test_a_number_spelled_as_words_is_compared_by_value():
    assert _numbers_in("I grew it to five thousand weekly users.", "50 weekly users") == ["five thousand"]
    assert _numbers_in("I grew it to fifty weekly users.", "50 weekly users") == []
    assert _numbers_in("I cut it by forty percent.", "Cut load time by 40%") == []
    assert _numbers_in("I cut it by forty percent.", "Cut load time by 30%") == ["forty"]
    assert _numbers_in("I ran two hundred and fifty tests.", "250 tests") == []
    assert _numbers_in("I handled 5 thousand rows.", "5,000 rows") == []
    assert _numbers_in("I handled 5 thousand rows.", "5 rows") == ["5 thousand"]
    assert _numbers_in("I wrote 50 tests.", "fifty tests") == []
    assert _numbers_in("I wrote sixty tests.", "none") == ["sixty"]


def test_small_words_used_loosely_are_no_number_claim():
    assert _numbers_in("One of the two things, a few times, one-on-one, for someone, at the twenty-first.", "x") == []
    assert _numbers_in("I can be in the office three days per week.", "x") == ["three"]
    assert _numbers_in("I tried it five, six times.", "5 and 6") == []
    assert _numbers_in("In 2025 one of my tools shipped.", "2025") == []


def test_the_posting_is_no_proof_of_the_students_own_work():
    posting = "Acme serves 10,000 users and runs SQL pipelines."

    def found(answer: str) -> list[str]:
        return [c.text for c in unsupported(
            answer, "Built a billing service", ("Acme",), posting=posting, company="Acme", spelled=True)]

    assert found("I served ten thousand users.") == ["ten thousand"]
    assert found("I have built SQL pipelines.") == ["SQL"]
    assert found("Your team serves ten thousand users with SQL.") == []
    assert found("I am excited that Acme serves 10,000 users.") == []


ODD = ["Python 3.11.4", "10.0.0.1", "12.05.2024", "555.010.1234", "9" * 400, "9" * 400 + " million", "3.11.4 thousand"]


@pytest.mark.parametrize("token", ODD)
@pytest.mark.parametrize("spelled", [False, True])
def test_a_token_that_is_no_plain_number_never_crashes_the_check(token, spelled):
    said = f"I used {token}."
    unsupported("I used Python.", token, spelled=spelled)
    unsupported("I used Python.", "Python", (token,), posting=token, spelled=spelled)
    unsupported(said, "Python", spelled=spelled)
    assert [c for c in unsupported(said, said, spelled=spelled) if c.kind == "number"] == []


def test_a_version_number_is_still_named_when_no_source_holds_it():
    assert _numbers_in("I used Python 3.11.4.", "Python") == ["3.11.4"]


@pytest.mark.parametrize(("answer", "own", "claimed"), [
    ("I saved $1.5M.", "saved 1.5 million", []),
    ("I saved 1.5 million.", "saved $1.5M", []),
    ("I had 50K users.", "fifty thousand users", []),
    ("I had fifty thousand users.", "50K users", []),
    ("I had 50K weekly users.", "50 weekly users", ["50K"]),
    ("I saved $2B.", "saved 2 billion", []),
    ("It was a six-month internship.", "6 months", []),
    ("It was a six-month internship.", "none", ["six"]),
    ("It was the twenty-first of the month.", "none", []),
    ("I started in twenty twenty-four.", "started in 2024", []),
    ("I saved one and a half million.", "saved 1.5 million", []),
    ("I saved one and a half million.", "saved 1 million", ["one and a half million"]),
])
def test_suffixes_months_years_and_halves(answer, own, claimed):
    assert _numbers_in(answer, own) == claimed


def _against_posting(answer: str, posting: str | None) -> list[str]:
    return [c.text for c in unsupported(
        answer, "Built a billing service", ("Initech",), posting=posting, company="Initech", spelled=True)]


@pytest.mark.parametrize("answer", [
    "I quickly built Kafka pipelines.",
    "We built Kafka pipelines.",
    "At Initech, we built Kafka pipelines.",
    "Having built Kafka pipelines, the work is familiar.",
    "I've been using Kafka.",
    "I use Kafka.",
    "I develop with Kafka.",
    "I design systems with Kafka.",
    "I write Kafka consumers.",
    "I am proficient in Kafka.",
    "I am familiar with Kafka.",
    "I am fluent in Kafka.",
    "I am skilled with Kafka.",
    "I am experienced with Kafka.",
    "I applied Kafka to billing.",
    "I learned Kafka.",
    "Your team runs billing, and I built Kafka pipelines.",
])
def test_what_the_applicant_says_they_did_needs_their_own_facts(answer):
    assert _against_posting(answer, "We run Kafka.") == ["Kafka"]


@pytest.mark.parametrize("answer", [
    "My background fits your team, which runs Kafka.",
    "I would bring my skills to a team serving 10,000 users.",
    "I have long admired how your team runs Kafka.",
    "I have followed your work on Kubernetes.",
    "I need to see how your team runs Kafka.",
    "I applied to Initech because of Kafka.",
    "I learned about Kafka from the posting.",
    "I am writing to apply for the role that uses Kafka.",
    "I want to help Initech serve 10,000 users with Kafka.",
])
def test_a_sentence_about_the_company_may_rest_on_the_posting(answer):
    assert _against_posting(answer, "Your team runs Kafka and Kubernetes for 10,000 users.") == []


def test_without_the_posting_only_the_applicants_own_clause_is_judged():
    assert _against_posting("My background fits your team, which runs Kafka.", None) == []
    assert _against_posting("I quickly built Kafka pipelines.", None) == ["Kafka"]


@pytest.mark.parametrize(("answer", "claims"), [
    ("I led a team of ten engineers.", ["ten"]),
    ("I managed teams of twelve.", ["twelve"]),
    ("I led the team of ten engineers.", ["ten"]),
    ("I oversaw ten engineers.", ["ten"]),
    ("I possess solid Docker skills.", ["Docker"]),
    ("I would like to work with the platform team of ten engineers.", []),
    ("I am excited to join a team of ten engineers.", []),
])
def test_a_team_the_student_led_is_theirs_and_the_posting_s_team_is_not(answer, claims):
    posting = "Docker. Join a team of ten engineers. Teams of twelve run the platform team."
    found = unsupported(answer, "Built a parser in Python.", posting=posting, spelled=True)
    assert [c.text for c in found] == claims


@pytest.mark.parametrize(("answer", "claims"), [
    ("With 3+ years of Java, I am a strong fit.", ["3", "Java"]),
    ("With 20 years of history, Globex is a place to learn.", []),
])
def test_years_the_letter_opens_with_are_the_student_s_when_i_follows(answer, claims):
    posting = "3+ years of Java. 20 years of history."
    found = unsupported(answer, "Built a parser in Python.", ("Globex",), posting=posting, company="Globex", spelled=True)
    assert [c.text for c in found] == claims


def test_a_company_named_a_does_not_make_every_a_the_employer():
    found = unsupported("I built a Kafka pipeline.", "Built a parser.", ("A",), posting="Kafka", company="A")
    assert [c.text for c in found] == ["Kafka"]


@pytest.mark.parametrize("piece", ["with ", "with years ", "with 3 years of "])
def test_a_long_odd_line_is_checked_quickly(piece):
    start = time.perf_counter()
    unsupported(piece * 900, "Built a parser.", spelled=True)
    assert time.perf_counter() - start < 1
