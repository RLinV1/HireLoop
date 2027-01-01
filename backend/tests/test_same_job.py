"""When two postings are the same job (app/scraper/same_job.py). The titles are
real ones, from Jobright's lists and the boards they came from."""

import datetime as dt
from types import SimpleNamespace

import pytest

from app.scraper.lists import _can_be, _Employers
from app.scraper.same_job import BoardPostings, Places, Posting, company_key, read_title
from app.scraper.schedules import BOARDS_CSV, _load_csv
from app.services.location_resolver import LocationResolver

US_STATES = {"US-CA": "California", "US-TX": "Texas", "US-WA": "Washington", "US-NY": "New York"}


@pytest.fixture(scope="module")
def places():
    return Places(LocationResolver({"US", "CA", "GB"}, US_STATES))


@pytest.mark.parametrize(("one", "other"), [
    ("Software Engineer New Grad (Onsite)", "Software Engineer New Grad"),
    ("Entry Level C++ Software Engineer (Spring 2027 Graduates)", "Entry Level C++ Software Engineer"),
    ("Software Engineer, Full Stack - New College Grad 2027", "Software Engineer New Grad - Full Stack"),
    ("Embedded Software Engineer - Entry-Level", "Embedded Software Engineer, Early Career"),
    ("Software Engineer Internship - Summer 2027", "Software Engineer Intern"),
    ("R&D Software Engineer", "R and D Software Engineer"),
    ("Data Analyst I, Strategic Planning", "Data Analyst 1 - Strategic Planning"),
    ("Intern, Software Engineering", "Software Engineer Intern"),
    ("2027 Summer Internship Program - Quality Outcomes", "2027 Summer Internship - Quality Outcomes"),
    ("Data Science Analyst - Audit AI, Summer 2027 (Co-op/Internship) - 4 Months",
     "Data Science Analyst Co-op Intern - Audit AI"),
    ("Data Scientist Intern, Summer 2027 (Co-op/Internship) - 4 months", "Data Scientist Intern Co-op"),
])
def test_noise_does_not_part_one_job(one, other):
    assert read_title(one).same(read_title(other))


@pytest.mark.parametrize(("one", "other"), [
    ("Software Engineer (Starship)", "Software Engineer (Starshield)"),
    ("Software Engineer (Starship)", "Software Engineer (Starfall)"),
    ("Software Engineer, New Grad - Warp Speed", "Software Engineer, New Grad - Commercial"),
    ("Software Engineer - Middleware", "Software Engineer - Wireless"),
    ("Software Engineer Associate", "Software Engineer"),
    ("Software Engineer I", "Software Engineer II"),
    ("C++ Software Engineer", "C# Software Engineer"),
    ("Software Engineer Intern", "Software Engineer"),
    ("Software Engineer Intern - Summer 2027", "Software Engineer Intern - Fall 2027"),
    ("Software Engineer Intern 2026", "Software Engineer Intern 2027"),
    ("Graduate Software Engineer Intern", "Software Engineer Intern"),
    ("Remote Sensing Engineer", "Sensing Engineer"),
    ("Java Spring Engineer", "Java Engineer"),
    ("New Grad", "Early Career 2027"),
    ("Business Analyst Intern - 4 Months", "Business Analyst Intern - 8 Months"),
    ("Software Engineering", "Software Engineer"),
    ("Internship Program Manager", "Internship Manager"),
])
def test_a_word_that_names_the_job_parts_two(one, other):
    assert not read_title(one).same(read_title(other))
    assert not read_title(one).same(read_title(other), any_level=True)


def test_a_level_only_one_title_states_parts_two_unless_asked():
    stated, silent = read_title("Embedded Software Engineer - Entry-Level"), read_title("Embedded Software Engineer")
    assert not stated.same(silent)
    assert stated.same(silent, any_level=True)


@pytest.mark.parametrize(("title", "location", "bare", "place"), [
    ("2027 New Grad / AI Software Engineer (NY)", "New York, NY, United States", "2027 New Grad / AI Software Engineer",
     "New York, NY, United States"),
    ("2027 New Grad | AI Software Engineer (SF)", "San Francisco, CA", "2027 New Grad | AI Software Engineer", "San Francisco, CA"),
    ("Data Intern - Austin, TX", "Austin, TX", "Data Intern", "Austin, TX"),
    ("Data Intern (Austin) (TX)", "Austin, TX", "Data Intern", "Austin, TX"),
    ("Data Intern (Hybrid, Austin)", "Austin, TX", "Data Intern", "Austin, TX"),
    ("Data Intern (Hybrid)", "Austin, TX", "Data Intern", "Austin, TX"),
    ("Software Engineer (Starship)", "Austin, TX", "Software Engineer (Starship)", "Austin, TX"),
    ("Software Engineer (NY)", "Austin, TX", "Software Engineer (NY)", "Austin, TX"),
    ("Software Engineer (NY)", "New York, NY; San Francisco, CA", "Software Engineer", "New York, NY"),
    ("Software Engineer (NY)", None, "Software Engineer (NY)", None),
    ("Software Engineer - Austin Energy", "Austin, TX", "Software Engineer - Austin Energy", "Austin, TX"),
])
def test_a_title_drops_only_the_place_its_own_posting_is_in(places, title, location, bare, place):
    assert places.read(title, location) == (read_title(bare), place)


@pytest.mark.parametrize("title", ["AI and Agentic Engineering Intern (PhD)", "Software Engineering Intern - Ph.D."])
def test_a_degree_is_no_place(places, title):
    read, location = places.read(title, "US, CA, San Jose, Rio Robles")
    assert location == "US, CA, San Jose, Rio Robles"
    assert not read.same(read_title(title.rpartition(" Intern")[0] + " Intern"))


def test_an_internship_list_makes_a_silent_title_an_internship():
    assert read_title("Software Engineer", student=True).same(read_title("Software Engineer Intern"))
    assert not read_title("Software Engineer", student=True).same(read_title("Software Engineer"))
    assert read_title("Software Engineer Co-op", student=True).same(read_title("Software Engineer Co-op"))


@pytest.mark.parametrize(("one", "other"), [
    ("U-Haul", "Uhaul"),
    ("Sun Life", "Sunlife"),
    ("Dave & Buster's Inc.", "Dave & Busters"),
    ("JP Morgan Chase", "JPMorganChase"),
])
def test_company_key_ignores_spaces_and_punctuation(one, other):
    assert company_key(one) == company_key(other)


@pytest.mark.parametrize(("listed", "website", "board"), [
    ("BMO", "bmo.com", "Bank of Montreal"),
    ("PNC", "pnc.com", "PNC Financial Services"),
    ("The TJX Companies, Inc.", "tjx.com", "TJX"),
    ("DISH TV", "dish.com", "EchoStar"),
    ("Boost Mobile", "boostmobile.com", "EchoStar"),
    ("Cable One/Sparklight Careers", "cableone.biz", "Cable One"),
    ("Albertsons Companies", "albertsonscompanies.com", "Albertsons"),
    ("Intermountain Health", "intermountainhealthcare.org", "Intermountain Healthcare"),
    ("Securitas Security Services USA, Inc.", "securitasinc.com", "Securitas"),
    ("Dollar Tree Stores", "dollartree.com", "Dollar Tree"),
    ("Nestl\u00e9", "nestle.com", "Nestle"),
    ("Southwest Airline Career Page", "southwest.com", "Southwest Airlines"),
    ("Gerber Collision & Glass", "gerbercollision.com", "The Boyd Group"),
    ("N.C. Department of Information Technology", "it.nc.gov", "State of North Carolina"),
    ("State of Oklahoma", "oklahoma.gov", "Oklahoma State Government"),
    ("RSM US LLP", "rsmus.com", "RSM"),
    ("Patterson Companies, Inc.", "pattersoncompanies.com", "Patterson"),
])
def test_a_name_pair_joins_a_company_only_at_its_own_website(listed, website, board):
    assert company_key(listed, website) == company_key(board)
    assert company_key(listed, "example.com") != company_key(board)


def test_company_key_drops_only_legal_words_and_the():
    assert company_key("The Boeing Company") == company_key("Boeing")
    assert company_key("Relay Technologies") != company_key("Relay")
    assert company_key("Acme, Inc.") == company_key("ACME")
    assert company_key("Scout AI") != company_key("Scout")


@pytest.mark.parametrize(("one", "other"), [
    ("Palantir Technologies", "Palantir"),
    ("CACI International Inc", "CACI"),
    ("SambaNova", "SambaNova Systems"),
    ("General Atomics Aeronautical Systems, Inc.", "General Atomics"),
    ("BMO Bank", "Bank of Montreal"),
    ("Atlantic Health System", "Atlantic Health"),
    ("Woven by Toyota", "Woven"),
    ("Copart of Connecticut", "Copart"),
    ("Ferguson Enterprises", "Ferguson"),
    ("The Charles Stark Draper Laboratory", "Draper"),
    ("Holmanautogroup", "Holman"),
])
def test_a_company_two_sources_name_differently_is_one(one, other):
    assert company_key(one) == company_key(other)


def test_shield_is_shield_ai_only_by_its_website():
    assert company_key("Shield", "shield.ai") == company_key("Shield AI")
    assert company_key("Shield", "shieldtp.com") != company_key("Shield AI")
    assert company_key("Shield") != company_key("Shield AI")


@pytest.mark.parametrize(("one", "other"), [
    ("Authentic Brands Group", "Authentic"),
    ("Applied Intuition", "Intuition"),
    ("General Intuition & Medal", "Applied Intuition"),
    ("Blue Shield of California", "Shield AI"),
    ("Relay Technologies", "Relay"),
    ("Odyssey Systems", "Odyssey"),
    ("Acuity International", "Acuity"),
])
def test_names_that_only_share_a_word_stay_apart(one, other):
    assert company_key(one) != company_key(other)


@pytest.mark.parametrize(("token", "listed"), [
    ("boydcorp.wd12/boyd_careers", [("Boyd", "boydcorp.com"), ("Boyd Corporation", "boydcorp.com")]),
    ("boydgroup.wd1/boydcareers", [
        ("Boyd Group Services Inc.", "boydgroup.com"), ("The Boyd Group", "boydgroup.com"), ("Boyd Group", None),
        ("Boyd", "boydgroup.com"), ("Gerber Collision & Glass", "gerbercollision.com"),
    ]),
    ("ontic", [("Ontic", "ontic.co"), ("Ontic", "ontic.ai"), ("Ontic Technologies", None)]),
    ("ontic.wd103/onticcareers", [("Ontic", "ontic.com")]),
    ("ashby/roadrunner", [("Roadrunner", "roadrunner.ai")]),
    ("greenhouse/roadrunner", [("RoadRunner", "roadrunnerwm.com"), ("RoadRunner Recycling Inc.", None)]),
    ("rrts.wd1/careers", [("Roadrunner", "rrts.com"), ("Roadrunner Freight", None)]),
    ("brunswick.wd1/search", [("Brunswick Corporation", "brunswick.com"), ("Brunswick", None)]),
    ("brunswickgroup", [("Brunswick Group", None), ("Brunswick", "brunswickgroup.com")]),
    ("careers.andersen.com", [("Andersen", "andersen.com")]),
    ("andersen.wd12/andersen_external_career_site", [
        ("Andersen Corporation", None), ("Andersen Corp.", None), ("Andersen", "andersenwindows.com"),
    ]),
    ("brainco", [("Brain Co.", "brain.co"), ("Brain", "brain.co")]),
    ("braincorporation", [("Brain Corp", None), ("Brain Corporation", None), ("Brain", "braincorp.com")]),
    ("greenhouse/figure", [("Figure", "figure.com"), ("Figure Lending", None)]),
    ("figureai", [("Figure", "figure.ai")]),
    ("foxfactory.wd1/fox", [("Fox Factory", "ridefox.com")]),
    ("fox.wd1/domestic", [("Fox Corporation", "foxcorporation.com")]),
])
def test_companies_that_share_a_name_match_only_their_own_board(token, listed):
    boards = {f"{board['ats']}/{board['token']}": company_key(board["company"]) for board in _load_csv(BOARDS_CSV)}
    own = [name for name in boards if name == token or name.partition("/")[2] == token]
    assert len(own) == 1
    for company, website in listed:
        assert [name for name, key in boards.items() if key == company_key(company, website)] == own


def test_the_two_authentics_have_their_own_names():
    names = {board["token"]: board["company"] for board in _load_csv(BOARDS_CSV)}
    assert company_key(names["authenticbrandsgroup"]) != company_key(names["authenticinsurance"])


@pytest.mark.parametrize(("one", "other"), [
    ("Austin, TX, United States", "Austin, Texas"),
    ("Austin, TX, United States", "Seattle, WA; Austin, TX"),
    ("California, United States", "San Diego, CA"),
    ("United States", "San Diego, CA"),
    ("Toronto, ON, Canada", "Canada"),
    ("London, England, United Kingdom", "London"),
    ("Austin, TX, United States", None),
    ("Austin, TX, United States", "3 Locations"),
])
def test_places_that_can_be_one(places, one, other):
    assert places.agree(one, other) and places.agree(other, one)


@pytest.mark.parametrize(("one", "other"), [
    ("Palo Alto, CA, United States", "Hawthorne, CA"),
    ("Austin, TX, United States", "Seattle, WA"),
    ("United States", "London, United Kingdom"),
    ("Toronto, ON, Canada", "Vancouver, BC, Canada"),
])
def test_places_that_cannot_be_one(places, one, other):
    assert not places.agree(one, other) and not places.agree(other, one)


@pytest.mark.parametrize(("listed", "on_board", "sure"), [
    ("Remote", "Remote", True),
    ("Remote", "Remote - United States", True),
    ("Remote", "Remote, Canada", False),
    ("Remote", "Remote - London, United Kingdom", False),
    ("Remote, Canada", "Remote, Canada", True),
])
def test_remote_alone_is_not_remote_abroad(places, listed, on_board, sure):
    assert places.surely_agree(listed, on_board) is sure
    assert places.surely_agree(on_board, listed) is sure


@pytest.mark.parametrize(("days", "can"), [(5, True), (12, False), (13, False)])
def test_a_job_near_the_windows_edge_may_be_an_unseen_older_posting(days, can):
    now = dt.datetime(2026, 12, 24, tzinfo=dt.UTC)
    first = (now - dt.timedelta(days=days)).isoformat()
    either = SimpleNamespace(posted_at=first)
    assert _can_be(either, either.posted_at, True, now) is can
    assert _can_be(either, either.posted_at, False, now)


@pytest.mark.parametrize(("listed", "on_board", "link"), [
    ("Roma, TX, United States", ["Roma, TX, US", "Port Lavaca, TX, US", "Corpus Christi, TX, US"], "0"),
    ("Roma, Texas, United States", ["Port Lavaca, TX, US", "Roma, TX, US"], "1"),
    ("Roma, TX, United States", ["Roma, TX, US", "Roma, TX, US"], None),
    ("Roma, TX, United States", ["Roma, TX, US", "Texas, US"], None),
    ("Roma, TX, United States", ["Roma, TX, US", None], None),
    ("Roma, TX, United States", ["Port Lavaca, TX, US", "Falfurrias, TX, US"], None),
    ("St. Hedwig, TX, United States", ["Roma, TX, US", "Saint Hedwig, TX, US"], "1"),
    ("Roma, TX, United States", ["Port Lavaca, TX, US"], None),
    ("Roma, TX, United States", ["Port Lavaca, TX, US", "Texas, US"], "1"),
    ("Roma, TX, United States", ["Port Lavaca, TX, US; Roma, TX, US"], "0"),
    ("Roma, TX, United States", ["United States, Texas, Roma"], "0"),
    ("Linden, TX, United States", ["Lebanon, TX, US", "Linden, TX, US"], "1"),
    ("Toronto, ON, Canada", ["Canada, Ontario, Toronto"], "0"),
    ("Roma, TX, United States", ["Remote, TX, US"], "0"),
    ("Austin, TX, United States", ["HQ, Austin, TX"], "0"),
    ("Texas, United States", ["Roma, TX, US", "Port Lavaca, TX, US"], None),
])
def test_a_posting_that_names_another_town_is_another_job(places, listed, on_board, link):
    postings = [Posting(f"https://jobs.acme.com/{'abc'[n]}", "Field Technician", place, None)
                for n, place in enumerate(on_board)]
    found = _Employers(places, {"acme": BoardPostings(postings, False)}).posting(
        "acme", read_title("Field Technician"), listed, "https://jobright.ai/jobs/info/1", None
    )
    assert found == (postings[int(link)] if link else None)
