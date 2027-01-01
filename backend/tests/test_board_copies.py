"""One job on two of a company's boards becomes one (app/scraper/board_copies.py).
Every posting here is a real one from the 2026-12-31 job postings snapshot,
except the Workday pair, which is built in the shape of Autodesk's `ext` and
`uni` sites (`shortlist._requisition`)."""

import datetime as dt
import uuid

import pytest

from app.scraper import board_copies
from app.scraper.board_copies import Stored, board_of, find_copies
from app.scraper.same_job import Places
from app.services.location_resolver import LocationResolver

US_STATES = {"US-CA": "California", "US-TX": "Texas", "US-WA": "Washington", "US-NY": "New York",
             "US-NC": "North Carolina", "US-FL": "Florida"}
DAY = dt.datetime(2026, 12, 22, 15, tzinfo=dt.UTC)

BGE_MAIN = "https://job-boards.greenhouse.io/bgeinc/jobs/5517453008"
BGE_CAMPUS = "https://job-boards.greenhouse.io/bgeinccampus/jobs/5517452008"
BGE_PLACE = "10777 Westheimer Road, Suite 400, Houston, Texas 77042"
BGE_TITLE = "HOUSTON - Hydrology and Hydraulics, Internship"


@pytest.fixture(scope="module")
def places() -> Places:
    return Places(LocationResolver({"US", "CA", "GB", "SG"}, US_STATES))


def _job(url: str, title: str, place: str | None, company: str = "BGE", *, days: float = 0,
         student: bool = True, described: bool = True) -> Stored:
    return Stored(uuid.uuid5(uuid.NAMESPACE_URL, url), url, company, title, place, student,
                  DAY + dt.timedelta(days=days), DAY, described)


def _joined(pairs) -> set[tuple[str, str]]:
    return {(keep.apply_url, drop.apply_url) for keep, drop in pairs}


def test_a_campus_board_copy_joins_the_main_boards(places):
    main, campus = _job(BGE_MAIN, BGE_TITLE, BGE_PLACE), _job(BGE_CAMPUS, BGE_TITLE, BGE_PLACE)
    assert _joined(find_copies([main, campus], places)) == {(BGE_MAIN, BGE_CAMPUS)}


def test_the_copy_with_a_description_is_kept(places):
    main = _job(BGE_MAIN, BGE_TITLE, BGE_PLACE, described=False)
    campus = _job(BGE_CAMPUS, BGE_TITLE, BGE_PLACE)
    assert _joined(find_copies([main, campus], places)) == {(BGE_CAMPUS, BGE_MAIN)}


def test_a_year_in_one_title_is_still_one_job(places):
    one = _job("https://job-boards.greenhouse.io/asteraearlycareer2026/jobs/4767526005",
               "Layout Engineer Intern", "Singapore, Singapore", "Astera Labs")
    other = _job("https://job-boards.greenhouse.io/asteralabs/jobs/4767403005",
                 "Layout Engineer Intern, Summer 2027", "Singapore, Singapore", "Astera Labs")
    assert len(find_copies([one, other], places)) == 1


@pytest.mark.parametrize("change", [
    {"title": "HOUSTON - Hydrology and Hydraulics, New Grad", "student": False},
    {"place": "2595 Dallas Pkwy., Suite 101, Frisco, Texas 75034"},
    {"days": 9},
    {"company": "BGE Kitchen"},
], ids=["another level", "another office", "weeks apart", "another company"])
def test_what_differs_keeps_two_jobs(places, change):
    main = _job(BGE_MAIN, BGE_TITLE, BGE_PLACE)
    campus = _job(BGE_CAMPUS, change.get("title", BGE_TITLE), change.get("place", BGE_PLACE),
                  change.get("company", "BGE"), days=change.get("days", 0), student=change.get("student", True))
    assert find_copies([main, campus], places) == []


def test_one_board_is_never_joined_to_itself(places):
    """Kong listed four openings of one job on its one board: each is a posting
    someone can apply to."""
    kong = [
        _job(f"https://jobs.ashbyhq.com/kong/{uid}/application", "Account Development Representative (Austin, TX)",
             "Texas, United States", "Kong", student=False)
        for uid in ("d0500367-9aed-461d-9077-7ad57c650c74", "00f77d8f-ecbe-4f71-aec1-d72aa4c4407a",
                    "10fdc580-a279-4a1c-863b-7fdc934be111", "4c285d2a-2891-4c48-b78b-c1f9ef5ac408")
    ]
    assert find_copies(kong, places) == []


def test_two_openings_on_each_board_cannot_be_paired(places):
    """think-cell listed one job twice on each of its two boards: which copy is
    which cannot be told, so all four stay."""
    title, place = "Junior Account Manager DACH (f/m/d)", "Berlin (Germany), Munich (Germany)"
    jobs = [
        _job(f"https://job-boards.eu.greenhouse.io/{board}/jobs/{number}", title, place, "think-cell", student=False)
        for board, number in (("thinkcellsoftware", 5088050101), ("thinkcellsoftware", 5088048101),
                              ("think-cell", 5088049101), ("think-cell", 5088047101))
    ]
    assert find_copies(jobs, places) == []


def test_two_numbers_on_one_workday_site_are_two_jobs(places):
    """BMO's `external` and `campus` sites listed one title under two
    requisitions. A requisition is what Workday says a job is."""
    title, place = "Personal Banking Associate, Summer 2027 (Co-op/Internship) - 4 months", "Halifax, NS, CAN"
    one = _job("https://bmo.wd3.myworkdayjobs.com/external/job/Halifax-NS-CAN/Personal-Banking-Associate--Summer-2027"
               "--Co-op-Internship----4-months_R260033218", title, place, "BMO")
    other = _job("https://bmo.wd3.myworkdayjobs.com/campus/job/Halifax-NS-CAN/Personal-Banking-Associate--Summer-2027"
                 "--Co-op-Internship----4-months_R260034137-1", title, place, "BMO")
    assert find_copies([one, other], places) == []


def test_one_workday_requisition_on_two_sites_is_one_job(places):
    ext = _job("https://autodesk.wd1.myworkdayjobs.com/ext/job/San-Francisco-CA-USA/Software-Engineer-Intern_25WD90001",
               "Software Engineer Intern", "San Francisco, CA, USA", "Autodesk")
    uni = _job("https://autodesk.wd1.myworkdayjobs.com/uni/job/San-Francisco-CA-USA/Intern--Software-Engineer_25WD90001",
               "Intern, Software Engineer", "San Francisco, CA, USA", "Autodesk", described=False)
    assert _joined(find_copies([ext, uni], places)) == {(ext.apply_url, uni.apply_url)}


def test_one_requisition_in_two_places_keeps_both(places):
    """Joining them would lose the place the copy names."""
    ext = _job("https://autodesk.wd1.myworkdayjobs.com/ext/job/San-Francisco-CA-USA/Software-Engineer-Intern_25WD90001",
               "Software Engineer Intern", "San Francisco, CA, USA", "Autodesk")
    uni = _job("https://autodesk.wd1.myworkdayjobs.com/uni/job/Austin-TX-USA/Software-Engineer-Intern_25WD90001",
               "Software Engineer Intern", "Austin, TX, USA", "Autodesk")
    assert find_copies([ext, uni], places) == []


def test_a_pair_an_admin_parted_stays_two(places):
    main, campus = _job(BGE_MAIN, BGE_TITLE, BGE_PLACE), _job(BGE_CAMPUS, BGE_TITLE, BGE_PLACE)
    assert find_copies([main, campus], places, apart={frozenset((main.id, campus.id))}) == []


def test_a_board_is_its_system_and_token():
    assert board_of(BGE_MAIN) == "greenhouse/bgeinc"
    assert board_of(BGE_CAMPUS) == "greenhouse/bgeinccampus"
    assert board_of("https://example.com/careers/123") == "example.com"


def test_the_pass_can_be_turned_off(monkeypatch):
    monkeypatch.setenv("JOBS_JOIN_COPIES", "0")
    assert not board_copies.on()
    monkeypatch.delenv("JOBS_JOIN_COPIES")
    assert board_copies.on()
