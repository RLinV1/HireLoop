import uuid
from collections import Counter

from sqlalchemy import Row, literal, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.jobs import Job_Post
from app.queries.jobs.filters import LISTED, JobFilters, matching, on_jobs_page
from app.queries.jobs.listings import LISTING_COLUMNS, to_listing
from app.queries.jobs.recommendations import _INDEX_ORDER, _PLANNER_DEFAULTS, JOB_HALF
from app.queries.preferences import fetch_hidden_sites
from app.schemas.jobs import JobListing
from app.scraper.same_job import Title, company_key, read_title

MIN_SIMILARITY = 0.75
MOST = 4
PER_COMPANY = 2
NEAREST = 200


def _identity(row: Row) -> tuple[str, Title]:
    return (
        company_key(row.company_name, row.company_domain),
        read_title(row.title, student=row.job_type == "internship"),
    )


def pick_similar(source: Row, rows: list[Row]) -> list[Row]:
    seen = [_identity(source)]
    from_company: Counter[str] = Counter()
    picked: list[Row] = []
    for row in sorted(rows, key=lambda r: -r.similarity):
        if row.similarity < MIN_SIMILARITY or len(picked) == MOST:
            break
        company, title = _identity(row)
        if from_company[company] == PER_COMPANY or any(c == company and title.same(t) for c, t in seen):
            continue
        seen.append((company, title))
        from_company[company] += 1
        picked.append(row)
    return picked


async def similar_jobs(db: AsyncSession, job_id: uuid.UUID, applicant_id: uuid.UUID | None) -> list[JobListing]:
    source = (await db.execute(
        select(
            Job_Post.embedding, Job_Post.title, Job_Post.company_name,
            Job_Post.company_domain, Job_Post.job_type,
        ).where(Job_Post.id == job_id, LISTED)
    )).first()
    if source is None or source.embedding is None:
        return []
    filters = JobFilters(
        tracked_by=applicant_id,
        hidden_sites=await fetch_hidden_sites(db, applicant_id) if applicant_id else (),
    )
    await db.execute(_INDEX_ORDER)
    ids = (await db.scalars(
        select(Job_Post.id)
        .where(
            on_jobs_page(), Job_Post.id != job_id, Job_Post.embedding.is_not(None),
            or_(
                Job_Post.company_name.is_distinct_from(source.company_name),
                Job_Post.title.is_distinct_from(source.title),
            ),
            *matching(filters),
        )
        .order_by(JOB_HALF.cosine_distance(source.embedding))
        .limit(NEAREST)
    )).all()
    await db.execute(_PLANNER_DEFAULTS)
    if not ids:
        return []
    similarity = literal(1.0) - Job_Post.embedding.cosine_distance(source.embedding)
    rows = (await db.execute(
        select(*LISTING_COLUMNS, similarity.label("similarity"))
        .where(Job_Post.id.in_(ids), LISTED)
        .order_by(Job_Post.id)
    )).all()
    return [to_listing(row) for row in pick_similar(source, rows)]
