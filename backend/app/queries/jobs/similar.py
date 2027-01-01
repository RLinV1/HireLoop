import uuid
from collections import Counter

from sqlalchemy import Row, case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.job_roles import Job_Role_Tag
from app.models.jobs import Job_Post
from app.queries.companies import fetch_hidden_companies
from app.queries.jobs.filters import LISTED, JobFilters, matching, on_jobs_page
from app.queries.jobs.listings import LISTING_COLUMNS, to_listing
from app.queries.preferences import fetch_hidden_sites
from app.schemas.jobs import JobListing
from app.scraper.same_job import Title, company_key, read_title

MIN_TITLE = 0.5
MIN_TITLE_SAME_ROLE = 0.3
SAME_ROLE = 0.3
SAME_TYPE = 0.1
MOST = 4
PER_COMPANY = 2
NEAREST = 200

FILLER = (
    r"\m(interns?|internships?|co-?ops?|new grads?|new graduates?|graduates?|early careers?|entry[- ]level"
    r"|junior|jr|summer|fall|autumn|winter|spring|20[0-9][0-9]|full[- ]time|part[- ]time|campus"
    r"|programs?(?!\s+(manag|coordinat|analy|special|direct|lead|assist|assoc))"
    r"|hire|university|college|students?|trainee|apprentice(ship)?|remote|hybrid)\M"
)


def _identity(row: Row) -> tuple[str, Title]:
    return (
        company_key(row.company_name, row.company_domain),
        read_title(row.title, student=row.job_type == "internship"),
    )


def pick_similar(source: Row, rows: list[Row]) -> list[Row]:
    seen = [_identity(source)]
    from_company: Counter[str] = Counter()
    picked: list[Row] = []
    for row in sorted(rows, key=lambda r: -r.closeness):
        if len(picked) == MOST:
            break
        company, title = _identity(row)
        if from_company[company] == PER_COMPANY or any(c == company and title.same(t) for c, t in seen):
            continue
        seen.append((company, title))
        from_company[company] += 1
        picked.append(row)
    return picked


def _words(title):
    return func.regexp_replace(title, FILLER, " ", "gi")


async def similar_jobs(db: AsyncSession, job_id: uuid.UUID, applicant_id: uuid.UUID | None) -> list[JobListing]:
    source = (await db.execute(
        select(
            Job_Post.title, Job_Post.company_name, Job_Post.company_domain, Job_Post.job_type,
            _words(Job_Post.title).label("words"),
        ).where(Job_Post.id == job_id, LISTED)
    )).first()
    if source is None:
        return []
    filters = JobFilters(
        tracked_by=applicant_id,
        hidden_sites=await fetch_hidden_sites(db, applicant_id) if applicant_id else (),
        hidden_companies=await fetch_hidden_companies(db, applicant_id) if applicant_id else (),
        hide_ai_training=True,
    )
    roles = select(Job_Role_Tag.role_slug).where(Job_Role_Tag.job_id == job_id)
    same_role = Job_Post.id.in_(select(Job_Role_Tag.job_id).where(Job_Role_Tag.role_slug.in_(roles)))
    title = func.similarity(_words(Job_Post.title), source.words)
    closeness = (
        title
        + case((same_role, SAME_ROLE), else_=0.0)
        + case((Job_Post.job_type.is_not_distinct_from(source.job_type), SAME_TYPE), else_=0.0)
    ).label("closeness")
    ids = (await db.scalars(
        select(Job_Post.id)
        .where(
            on_jobs_page(), Job_Post.id != job_id,
            or_(
                Job_Post.company_name.is_distinct_from(source.company_name),
                Job_Post.title.is_distinct_from(source.title),
            ),
            title > case((same_role, MIN_TITLE_SAME_ROLE), else_=MIN_TITLE),
            *matching(filters),
        )
        .order_by(closeness.desc(), Job_Post.posted_at.desc().nulls_last(), Job_Post.id)
        .limit(NEAREST)
    )).all()
    if not ids:
        return []
    rows = (await db.execute(
        select(*LISTING_COLUMNS, closeness)
        .where(Job_Post.id.in_(ids), LISTED)
        .order_by(Job_Post.posted_at.desc().nulls_last(), Job_Post.id)
    )).all()
    return [to_listing(row) for row in pick_similar(source, rows)]
