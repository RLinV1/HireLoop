"""reread icims slug titles

An iCIMS list names a job only by its URL's slug, and a page read before the
page's title was stored is not read again. This marks those sources to be read
once more. Data only.

Revision ID: e5c1a9b47d20
Revises: d41a7c93e5b2
Create Date: 2026-12-24 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'e5c1a9b47d20'
down_revision: str | Sequence[str] | None = 'd41a7c93e5b2'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.execute(sa.text("""
        UPDATE job_sources js
        SET description_version = NULL, description_attempts = 0
        FROM job_postings jp, scraper_schedules ss
        WHERE jp.apply_url = js.apply_url
          AND ss.id = js.schedule_id
          AND ss.ats = 'icims'
          AND jp.status = 'published'
          AND jp.company_id IS NULL
          AND jp.added_by_student = FALSE
          AND jp.title = lower(jp.title)
          AND COALESCE(jp.posted_at, jp.created_at) >= now() - interval '14 days'
    """))


def downgrade() -> None:
    """Downgrade schema."""
