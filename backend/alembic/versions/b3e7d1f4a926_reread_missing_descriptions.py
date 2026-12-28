"""reread missing descriptions

Four readers saved jobs with no description and never read them again. This
marks each recent open job without one to be read once more. Data only.

Revision ID: b3e7d1f4a926
Revises: a8f3d5c7e214
Create Date: 2026-12-28 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'b3e7d1f4a926'
down_revision: str | Sequence[str] | None = 'a8f3d5c7e214'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.execute(sa.text("""
        UPDATE job_sources js
        SET description_version = NULL, description_attempts = 0
        FROM job_postings jp
        WHERE jp.apply_url = js.apply_url
          AND jp.description IS NULL
          AND jp.status = 'published'
          AND jp.company_id IS NULL
          AND jp.added_by_student = FALSE
          AND COALESCE(jp.posted_at, jp.created_at) >= now() - interval '14 days'
    """))


def downgrade() -> None:
    """Downgrade schema."""
