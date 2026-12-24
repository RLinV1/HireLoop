"""refetch wiped descriptions

A board read again wrote NULL over what a posting's own page gave, and its
source stayed stamped, so the page was never read again. This marks those
sources to be read once more. A page that has no description is stamped by
that read, so it is not read a second time. Data only.

Revision ID: b6e1f0a39c52
Revises: a4d8f1c6e2b7
Create Date: 2026-12-22 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'b6e1f0a39c52'
down_revision: str | Sequence[str] | None = 'a4d8f1c6e2b7'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

PAGE_SYSTEMS = (
    "greenhouse", "workable", "bamboohr", "rippling", "icims", "oracle",
    "workday", "eightfold", "jazzhr", "jobvite", "smartrecruiters", "successfactors",
)


def upgrade() -> None:
    """Upgrade schema."""
    systems = ", ".join(f"'{name}'" for name in PAGE_SYSTEMS)
    op.execute(sa.text(f"""
        UPDATE job_sources js
        SET description_version = NULL, description_attempts = 0
        FROM job_postings jp, scraper_schedules ss
        WHERE jp.apply_url = js.apply_url
          AND ss.id = js.schedule_id
          AND ss.ats IN ({systems})
          AND jp.status = 'published'
          AND jp.company_id IS NULL
          AND jp.added_by_student = FALSE
          AND jp.description IS NULL
          AND COALESCE(jp.posted_at, jp.created_at) >= now() - interval '14 days'
    """))


def downgrade() -> None:
    """Downgrade schema."""
