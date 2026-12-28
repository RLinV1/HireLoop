"""job_postings.source: SpeedyApply's list

A third public list a posting can come from (app/scraper/lists.py,
docs/job-pipeline.md).

Revision ID: b4d9e2a7f613
Revises: f1c6a9e3d852
Create Date: 2026-12-28 01:00:00.000000

"""
from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'b4d9e2a7f613'
down_revision: str | Sequence[str] | None = 'f1c6a9e3d852'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.drop_constraint('job_postings_source', 'job_postings', type_='check')
    op.create_check_constraint(
        'job_postings_source', 'job_postings',
        "source IS NULL OR source IN ('simplify', 'speedyapply', 'jobright')",
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("UPDATE job_postings SET source = 'simplify' WHERE source = 'speedyapply'")
    op.drop_constraint('job_postings_source', 'job_postings', type_='check')
    op.create_check_constraint(
        'job_postings_source', 'job_postings', "source IS NULL OR source IN ('simplify', 'jobright')",
    )
