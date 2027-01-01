"""job_postings.source: USAJOBS, read with a stack's own key

One more place a posting can come from (app/scraper/lists.py,
docs/job-pipeline.md).

Revision ID: f2d8b6a4c917
Revises: c6f2a9d4e1b8
Create Date: 2027-01-01 12:00:00.000000

"""
from collections.abc import Sequence

from alembic import op

revision: str = 'f2d8b6a4c917'
down_revision: str | Sequence[str] | None = 'c6f2a9d4e1b8'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.drop_constraint('job_postings_source', 'job_postings', type_='check')
    op.create_check_constraint(
        'job_postings_source', 'job_postings',
        "source IS NULL OR source IN ('simplify', 'speedyapply', 'coawp', 'careerkernel', 'jobright', 'usajobs')",
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("UPDATE job_postings SET source = 'simplify' WHERE source = 'usajobs'")
    op.drop_constraint('job_postings_source', 'job_postings', type_='check')
    op.create_check_constraint(
        'job_postings_source', 'job_postings',
        "source IS NULL OR source IN ('simplify', 'speedyapply', 'coawp', 'careerkernel', 'jobright')",
    )
