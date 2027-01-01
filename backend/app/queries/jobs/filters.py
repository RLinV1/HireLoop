"""
The job board's filters as WHERE clauses: JobFilters is what a request asked
for (routers/jobs.py read_filters builds it), and matching() turns it into
clauses over job_postings. Every query that lists, counts or scores the feed
narrows by LISTED, in_window() and matching(), so a count always describes
its list.

?location= matches a job by its job_locations rows: a country code ("US")
every job in that country, a state code ("US-CA") its state. A job the
location resolver couldn't place has no rows, so any location filter leaves
it out (models/CLAUDE.md, the resolver section), except a remote one: a
posting whose location is only "Remote" names no place to be in, so it
matches every place, and every place's count includes it (unplaced_remote).
Without that, Remote + United States hid 15 of the feed's 82 remote roles.

Pay is compared as a yearly figure, so an internship paid by the hour, week
or month and a new-grad role paid by the year meet one threshold: hourly x
2,080, weekly x 52, monthly x 12, the same full-time year the frontend's
options assume. A posting's top meets the minimum and its bottom the maximum,
and only US dollars compare: 88% of stated pay is USD, and the rest can't be
weighed against a dollar threshold without exchange rates. A job that states
no pay, or no value for a filtered column, is left out by that filter, as one
with no location is by ?location=, unless every option is picked (matching()).

The Jobs page reaches back RECENT_DAYS (two weeks, Raymond 2026-12-15:
"only the last 2 weeks jobs"): every query that lists, counts or scores
the feed adds in_window() to LISTED and matching(), which leaves out a job
posted before then unless the filters name their jobs by id, and Date
Posted (?posted_within=, 1 to 14 days) only narrows it. A job is dated by
its own posted_at (from its board's list, else its own page), else, when
neither states one, by when this stack first imported it (created_at).
The scraper keeps the same window (scraper/workit_scraper/shortlist.py
RECENT_DAYS; app/scraper/constants.py here), so the two must match. An older job stays in the table,
open: a saved or applied job, a lookup by link and auto apply's queue
still find it (LISTED alone).

A signed-in applicant's tracked jobs (job_applications, KAN-232) are left
out by tracked_by: applied and after, and saved (KAN-261) too, since a saved
job lives on the Tracker (KAN-217); a job auto apply holds
stays in. Auto apply's matches leave out every job the applicant has an
application for at any stage, queued or skipped too, by no_application_by:
a batch never picks a job the applicant saved.
"""

import datetime
import uuid
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Literal

from sqlalchemy import (
    ARRAY,
    ColumnElement,
    Text,
    and_,
    case,
    cast,
    exists,
    func,
    literal_column,
    not_,
    or_,
    select,
)

from app.auto_apply.hosts import (
    AUTO_APPLY_URL_PATTERN,
    GH_JID_URL_PATTERN,
    JOB_BOARD_URL_PATTERN,
    NAMED_FORM_PATTERN,
    systems_pattern,
)
from app.models import dto
from app.models.applications import Job_Application
from app.models.job_roles import Job_Role_Tag
from app.models.jobs import Job_Location, Job_Post
from app.models.scraper import Job_Source, Scraper_Schedule
from app.scraper.constants import RECENT_DAYS
from app.services import ai_training
from app.services.job_sites import (
    BYTEDANCE_URL_PATTERN,
    FOLDED,
    HOST_PATTERN,
    HOST_SITE,
    SITE_KEYS,
    SOURCE_KEYS,
)
from app.services.location_resolver import Place
from app.services.near_city import cities_near
from app.services.postings import LISTED, OPEN  # noqa: F401 (re-export)
from app.services.role_resolver import title_pattern

# The form auto apply opens for a job posting (KAN-376): its apply_url when
# that is on a hiring system the extension fills (app/auto_apply/hosts.py,
# where JobListing.auto_apply reads the same pattern); else the form its own
# job list names (form_url, iCIMS behind a company's careers site); for a job board's
# posting (LinkedIn, Indeed), the employer's own form its text names; else
# NULL. A company's own careers page is never followed through its text.
# Only a job board's row reads its description, so the feed stays light.
FORM_URL = case(
    (Job_Post.apply_url.op("~*")(AUTO_APPLY_URL_PATTERN), Job_Post.apply_url),
    (Job_Post.form_url.op("~*")(AUTO_APPLY_URL_PATTERN), Job_Post.form_url),
    (
        Job_Post.apply_url.op("~*")(JOB_BOARD_URL_PATTERN),
        func.replace(func.substring(Job_Post.description, NAMED_FORM_PATTERN), "&amp;", "&"),
    ),
)
# A job posting auto apply takes: it has a form. The matches and every
# queueing require it.
AUTO_APPLY_SUPPORTED = FORM_URL.is_not(None)


_SCRAPED_SITE = (
    select(func.min(case(FOLDED, value=Scraper_Schedule.ats, else_=Scraper_Schedule.ats)))
    .select_from(Job_Source)
    .join(Scraper_Schedule, Scraper_Schedule.id == Job_Source.schedule_id)
    .where(Job_Source.apply_url == Job_Post.apply_url)
    .correlate(Job_Post)
    .scalar_subquery()
)
SITE = func.coalesce(
    case((Job_Post.apply_url.op("~*")(BYTEDANCE_URL_PATTERN), "company")),
    _SCRAPED_SITE,
    case(HOST_SITE, value=func.substring(func.lower(Job_Post.apply_url), HOST_PATTERN)),
    case((Job_Post.apply_url.op("~*")(GH_JID_URL_PATTERN), "greenhouse")),
    "company",
)


def on_sites(sites: Sequence[str]) -> ColumnElement[bool]:
    picked = []
    if systems := [s for s in sites if s not in SOURCE_KEYS]:
        picked.append(SITE.in_([*systems, "jobright"] if "company" in systems else systems))
    if sources := [s for s in sites if s in SOURCE_KEYS]:
        picked.append(func.coalesce(Job_Post.source, "boards").in_(sources))
    return or_(*picked)


def not_on(job_systems: Sequence[str]) -> ColumnElement[bool]:
    '''
    true for a job posting whose form is on none of these job systems
    (KAN-467: the ones HireLoop turned off), read from FORM_URL, so a job
    board's posting naming a Workday form counts as Workday's
    '''
    return ~func.coalesce(FORM_URL, "").op("~*")(systems_pattern(job_systems))


def unplaced_remote() -> ColumnElement[bool]:
    '''
    true for a remote job with no job_locations rows: its posting says only
    "Remote" or "Work Remotely", which the resolver reads as no place. It
    names nowhere it must be done from, so a location filter keeps it.
    models/CLAUDE.md once filed these under ZZ, but that would have put them
    beside the roles in Peru and Colombia, hidden from Remote + United States
    all the same
    '''
    return and_(
        Job_Post.work_style == dto.work_style.remote,
        ~exists().where(Job_Location.job_id == Job_Post.id),
    )


def offered_in(places: Iterable[str]):
    '''
    true for a job with a job_locations row in any of these places, or a
    remote one that names no place (unplaced_remote). A state code is matched
    with its country too, so job_locations_place_idx, which leads with
    country, serves it
    '''
    clauses = [
        and_(Job_Location.country == p.country, Job_Location.state == p.state)
        if p.state
        else Job_Location.country == p.country
        for p in map(Place.from_code, places)
    ]
    return or_(
        exists().where(Job_Location.job_id == Job_Post.id, or_(*clauses)),
        unplaced_remote(),
    )


CITY_TRAILER = r"([^,;]+, [A-Z]{2})\M[^;]*"


def offered_near(cities: Sequence[str], miles: int) -> ColumnElement[bool]:
    '''
    true for a job whose location names a town within `miles` of one of these
    cities (services/near_city.py), for one in a picked city's state that
    names no city there, which can't be measured, and
    for a remote one that names no place (unplaced_remote)
    '''
    towns = sorted({town for city in cities for town in cities_near(city, miles)})
    states = sorted({city.rpartition(", ")[2] for city in cities})
    where = func.regexp_replace(
        func.coalesce(Job_Post.location_label, Job_Post.location_raw, ""), CITY_TRAILER, r"\1", "g"
    )
    return or_(
        func.string_to_array(where, "; ").bool_op("&&")(cast(towns, ARRAY(Text))),
        *(
            and_(
                exists().where(
                    Job_Location.job_id == Job_Post.id,
                    Job_Location.country == "US",
                    Job_Location.state == f"US-{state}",
                ),
                not_(where.op("~")(f", {state}(;|$)")),
            )
            for state in states
        ),
        unplaced_remote(),
    )


# A full-time year: the factor that turns each pay period into a yearly figure.
# Whole numbers, so a threshold and a posting's pay compare exactly.
YEARLY = {
    dto.salary_period.hour: 2080,
    dto.salary_period.week: 52,
    dto.salary_period.month: 12,
    dto.salary_period.year: 1,
}




def window_start(now: datetime.datetime | None = None) -> datetime.datetime:
    '''the oldest a job on the Jobs page may be: RECENT_DAYS before now'''
    return (now or datetime.datetime.now(datetime.UTC)) - datetime.timedelta(days=RECENT_DAYS)


def dated_since(cutoff: datetime.datetime) -> ColumnElement[bool]:
    '''
    posted at or after cutoff: by the job's own posted_at, else, for a job
    whose board states no date, by when it was first imported (created_at)
    '''
    return or_(
        Job_Post.posted_at >= cutoff,
        and_(Job_Post.posted_at.is_(None), Job_Post.created_at >= cutoff),
    )


def in_window(filters: "JobFilters") -> list[ColumnElement[bool]]:
    '''
    the Jobs page's window as WHERE clauses, beside LISTED and matching():
    none when the filters name their jobs by id (the feed page's scores, one
    job's, auto apply's queue), which are scored whatever their age
    '''
    return [] if filters.job_ids is not None else [dated_since(window_start())]


def on_jobs_page(now: datetime.datetime | None = None) -> ColumnElement[bool]:
    '''a listed job inside the Jobs page's window: what its counts count'''
    return and_(LISTED, dated_since(window_start(now)))


AI_TRAINING_GIG = or_(
    func.lower(func.coalesce(Job_Post.company_name, "")).in_(ai_training.COMPANIES),
    and_(
        Job_Post.title.op("~*")(f"{ai_training.GIGS}|{ai_training.TASKS}"),
        or_(
            Job_Post.title.op("~*")(ai_training.GIGS),
            not_(Job_Post.title.op("~*")(ai_training.BUILDERS)),
        ),
    ),
)


# Date Posted's choices, in days; the frontend's DATE_POSTED_OPTIONS match.
POSTED_WITHIN_DAYS = (1, 3, 7, RECENT_DAYS)


@dataclass(frozen=True)
class JobFilters:
    '''
    what the job board's filter row asked for. An empty field doesn't filter;
    several values in one field mean any of them
    '''
    places: Sequence[str] = ()
    near: Sequence[str] = ()
    miles: int = 0
    work_styles: Sequence[dto.work_style] = ()
    # The job_roles slugs the Role filter asked for; none means every role. A
    # job matches when it is tagged with any of them (job_role_tags).
    roles: Sequence[str] = ()
    # The roles the student typed that job_roles lacks (?custom_role=, as
    # raw_words reads them): a job matches when its title says one, its words
    # in order (title_says). Any of these or of `roles` keeps a job: they are
    # one Role filter.
    custom_roles: Sequence[Sequence[str]] = ()
    levels: Sequence[str] = ()
    # "internship" is a job type of its own (KAN-233).
    job_types: Sequence[str] = ()
    posted_since: datetime.datetime | None = None
    # Yearly figures in US dollars: ?min_pay=45&pay_per=hour is 93,600. A
    # posting matches when its pay range overlaps this one.
    min_yearly_pay: float | None = None
    max_yearly_pay: float | None = None
    # The start terms postings name ("Summer 2027") for the seasons asked for.
    # None: any start date. Empty: seasons were asked for that no posting
    # names, which matches nothing (never a placeholder value: Postgres
    # refuses some, as a NUL byte once proved with a 500).
    start_terms: Sequence[str] | None = None
    # "sponsors": the posting says it sponsors visas (KAN-168). A second
    # option, "not_ruled_out" (hide only postings that say no, keep the many
    # that say nothing), went in KAN-275: two visa filters read as one.
    visa: Literal["sponsors"] | None = None
    # ?q= (read_search): the roles it names, each of which a job must be
    # tagged with; the facts it names, each narrowing on its own beside the
    # filters above (a search's "remote" and a ticked Hybrid make nothing);
    # and the other words, each of which must be in the job's text or its
    # company's name. On the server, so a search reaches every job and not
    # only the page of them the feed has loaded.
    # The companies a search names, as job_postings holds them; a job at any
    # of them matches (a job has one company, so two named means either).
    query_companies: Sequence[str] = ()
    query_roles: Sequence[str] = ()
    # Each of query_roles, the phrases that named it (read_query's said): a
    # title saying all of them matches beside the tag. A role absent here is
    # the tag alone.
    query_role_words: Mapping[str, Sequence[Sequence[str]]] = field(default_factory=dict)
    query_levels: Sequence[str] = ()
    query_work_styles: Sequence[dto.work_style] = ()
    # The start terms postings name for the season or year searched for, as
    # start_terms above; None when the search named none.
    query_start_terms: Sequence[str] | None = None
    # The season or year as typed ("fall 2027", "2027"), which a title saying
    # it matches too, so a job whose start term is only in its title is found.
    query_start_phrases: Sequence[str] = ()
    # "remote" as typed, when searched for: a title saying it matches beside
    # the work_style column. Hybrid and onsite are the column alone.
    query_work_style_phrases: Sequence[str] = ()
    query_words: Sequence[str] = ()
    # The signed-in applicant: the jobs on their Tracker (saved,
    # applied and after) are left out. A job they only queued for auto apply
    # stays in. None (signed out) lists them all.
    tracked_by: uuid.UUID | None = None
    # Auto apply's matches (auto_apply/pipeline.py): every job this applicant
    # has an application for, at any stage, is left out, so a new batch
    # never queues a job twice or one they skipped. A saved job is left out
    # too (KAN-261): saving is the applicant's bookmark, and only their own
    # Auto Apply click queues it.
    no_application_by: uuid.UUID | None = None
    # Only job postings on a hiring system the extension fills
    # (AUTO_APPLY_SUPPORTED): auto apply's matches always, and the Jobs
    # page's "Auto Apply Supported" filter (?auto_apply=true).
    auto_apply_only: bool = False
    # With auto_apply_only: leave out job postings on these job systems
    # (KAN-467: the ones HireLoop turned off, auto_apply/queries.py
    # fetch_disabled_job_systems), so a batch never matches one.
    disabled_job_systems: Sequence[str] = ()
    # Only these job postings: the Applications page's saved and applied
    # jobs, scored as the Jobs page scores them (KAN-256). None: any.
    job_ids: Sequence[uuid.UUID] | None = None
    # One company's openings (?company=): every spelling its directory key
    # folds together (queries/companies.py), matched exactly. None: any
    # company; empty matches nothing.
    companies: Sequence[str] | None = None
    sites: Sequence[str] = ()
    hidden_sites: Sequence[str] = ()
    hidden_companies: Sequence[str] = ()
    hide_ai_training: bool = False


def job_type_matches(job_types: Sequence[str]) -> ColumnElement[bool]:
    '''
    a job of any of these types; an internship is a job type of its own
    (KAN-233), so this is a plain match
    '''
    return Job_Post.job_type.in_(job_types)


def yearly_pay(end: Literal["top", "bottom"] = "top") -> ColumnElement[float]:
    '''
    one end of a posting's pay range as a yearly figure, times its period's
    factor: the top (or its one amount, or its floor when it gives only that),
    or the bottom the same way round
    '''
    amount = (
        func.coalesce(Job_Post.salary_max, Job_Post.salary, Job_Post.salary_min)
        if end == "top"
        else func.coalesce(Job_Post.salary_min, Job_Post.salary, Job_Post.salary_max)
    )
    factor = case(
        *((Job_Post.salary_period == period, n) for period, n in YEARLY.items()),
        else_=None,
    )
    return amount * factor


def tagged_with(slugs: Iterable[str]) -> ColumnElement[bool]:
    '''
    true for a job tagged with any of these job_roles slugs. The primary key
    (job_id, role_slug) serves it
    '''
    return exists().where(
        Job_Role_Tag.job_id == Job_Post.id, Job_Role_Tag.role_slug.in_(list(slugs))
    )


def in_title(phrases: Iterable[str]) -> list[ColumnElement[bool]]:
    '''
    a clause per phrase, true for a title containing it, ignoring case: the
    raw match beside a search's start term and "remote". The title only, not
    the description: a description's "graduating in 2027" or "not remote" is
    no start or work style. No index, and none needed: it rides on the scan
    the column's own test already makes (about 0.2 ms over 1,096 jobs, 8 ms
    over 110,000, measured 2026-10-11)
    '''
    return [Job_Post.title.icontains(phrase, autoescape=True) for phrase in phrases]


def title_says(phrases: Sequence[Sequence[str]]) -> ColumnElement[bool]:
    '''
    true for a job whose title says each phrase, its words in order, as whole
    words in any spelling WORD_FORMS gives them (role_resolver.title_pattern):
    "software engineer" finds "Embedded Software Engineering". The title
    only, as in_title: a description's "work with our software engineers" is
    no software job. No index, like in_title: about 1.3 µs a title per
    one-word phrase (3 ms over 3,600 jobs, 140 ms over 108,000; 2026-10-13)
    '''
    return and_(*(Job_Post.title.regexp_match(title_pattern(p), flags="i") for p in phrases))


def word_matches(word: str) -> ColumnElement[bool]:
    '''
    true for a job whose text (title and description, fts, stemmed: "stripes"
    is "stripe") holds the word, or whose company's name contains it as
    typed. One word at a time, so "stripe intern" finds Stripe by its name
    even when its postings never say "intern" in a way the name could. A stop
    word ("at", "the") makes an empty query, numnode 0, and is passed over
    rather than matching nothing
    '''
    # The config written into the SQL, not bound: the parameter would have to
    # reach asyncpg as a regconfig, and a constant needs no such typing.
    query = func.plainto_tsquery(literal_column("'english'"), word)
    return or_(
        func.numnode(query) == 0,
        Job_Post.fts.bool_op("@@")(query),
        Job_Post.company_name.icontains(word, autoescape=True),
    )


def filter_levels(levels: Sequence[str]) -> list[str]:
    '''
    the experience_level values the Experience Level filter's picks match.
    Every internship counts as entry level (KAN-284), so new_grad ("Entry
    Level / New Grad") takes in student, the internships' level: Internship
    with Entry Level shows the internships rather than no job. The filter no
    longer offers student; an old link or saved preference that still sends
    it matches the internships alone. A search's "new grad" (query_levels)
    stays new_grad only: the words name that level, not the filter's option
    '''
    wanted = [*levels, "student"] if "new_grad" in levels else list(levels)
    return list(dict.fromkeys(wanted))


EVERY_WORKPLACE = frozenset(dto.work_style)
EVERY_LEVEL = frozenset({"new_grad", "experienced"})
EVERY_JOB_TYPE = frozenset(dto.job_type)
EVERY_SITE = frozenset(SITE_KEYS) - {"boards"}


def matching(filters: JobFilters) -> list[ColumnElement[bool]]:
    '''
    the WHERE clauses for these filters, beyond published and scraped. A
    filter with every option picked narrows nothing, so a posting that
    doesn't state it is kept too (the user's call, 2026-12-24)
    '''
    clauses: list[ColumnElement[bool]] = []
    where = [offered_in(filters.places)] if filters.places else []
    if filters.near:
        where.append(offered_near(filters.near, filters.miles))
    if where:
        clauses.append(or_(*where))
    if filters.work_styles and not EVERY_WORKPLACE <= set(filters.work_styles):
        clauses.append(Job_Post.work_style.in_(filters.work_styles))
    # One Role filter, any of: a picked role's tag, or a custom role's words
    # in the title (2026-11-16). A custom role has no tag, since no job_roles
    # row names it, so the title is all there is to match.
    either = [tagged_with(filters.roles)] if filters.roles else []
    either += [title_says([words]) for words in filters.custom_roles if words]
    if either:
        clauses.append(or_(*either))
    if filters.levels and not EVERY_LEVEL <= set(filters.levels):
        clauses.append(Job_Post.experience_level.in_(filter_levels(filters.levels)))
    if filters.job_types and not EVERY_JOB_TYPE <= set(filters.job_types):
        clauses.append(job_type_matches(filters.job_types))
    if filters.posted_since is not None:
        # Dated as the window and the Date Posted counts date it (facets.py),
        # so a job its board gives no date to is kept by when it was first
        # imported, and each choice lists what its count says.
        clauses.append(dated_since(filters.posted_since))
    if filters.min_yearly_pay is not None or filters.max_yearly_pay is not None:
        clauses.append(Job_Post.salary_currency == "USD")
    # Ranges overlap: the posting can pay at least the minimum (its top reaches
    # it) and starts at or under the maximum (its bottom is within it).
    if filters.min_yearly_pay is not None:
        clauses.append(yearly_pay("top") >= filters.min_yearly_pay)
    if filters.max_yearly_pay is not None:
        clauses.append(yearly_pay("bottom") <= filters.max_yearly_pay)
    if filters.start_terms is not None:
        # An empty list renders as an always-false IN.
        clauses.append(Job_Post.start_term.in_(filters.start_terms))
    if filters.companies is not None:
        clauses.append(Job_Post.company_name.in_(list(filters.companies)))
    if filters.sites:
        if not EVERY_SITE <= set(filters.sites):
            clauses.append(on_sites(filters.sites))
    elif filters.hidden_sites and filters.job_ids is None:
        clauses.append(not_(on_sites(filters.hidden_sites)))
    if filters.hidden_companies:
        clauses.append(or_(
            Job_Post.company_name.is_(None), Job_Post.company_name.not_in(list(filters.hidden_companies)),
        ))
    if filters.hide_ai_training:
        clauses.append(not_(AI_TRAINING_GIG))
    if filters.query_companies:
        clauses.append(Job_Post.company_name.in_(filters.query_companies))
    # Each role a search names narrows on its own: "ml software" is jobs
    # with both, unlike the Role filter's any of. A role is its tag or its
    # words in the title: the longest alias wins a title's words, so
    # "Embedded Software Engineer" is tagged embedded_engineer only, and a
    # search for "software" would miss it on the tag alone.
    for slug in filters.query_roles:
        said = filters.query_role_words.get(slug)
        clauses.append(or_(tagged_with([slug]), title_says(said)) if said else tagged_with([slug]))
    if filters.query_levels:
        clauses.append(Job_Post.experience_level.in_(filters.query_levels))
    if filters.query_work_styles:
        clauses.append(or_(
            Job_Post.work_style.in_(filters.query_work_styles),
            *in_title(filters.query_work_style_phrases),
        ))
    if filters.query_start_terms is not None:
        clauses.append(or_(
            Job_Post.start_term.in_(filters.query_start_terms),
            *in_title(filters.query_start_phrases),
        ))
    clauses.extend(word_matches(word) for word in filters.query_words)
    if filters.visa == "sponsors":
        clauses.append(Job_Post.sponsorship == dto.visa_sponsorship.sponsors)
    if filters.tracked_by is not None:
        clauses.append(~exists().where(
            Job_Application.job_id == Job_Post.id,
            Job_Application.applicant_id == filters.tracked_by,
            # Saved, applied and every stage after it (KAN-413). Named as the
            # stages that stay, which every database has (dto says why)
            Job_Application.stage.not_in(dto.ON_THE_JOBS_PAGE),
        ))
    if filters.no_application_by is not None:
        clauses.append(~exists().where(
            Job_Application.job_id == Job_Post.id,
            Job_Application.applicant_id == filters.no_application_by,
        ))
    if filters.auto_apply_only:
        clauses.append(AUTO_APPLY_SUPPORTED)
        if filters.disabled_job_systems:
            clauses.append(not_on(filters.disabled_job_systems))
    if filters.job_ids is not None:
        clauses.append(Job_Post.id.in_(list(filters.job_ids)))
    return clauses
