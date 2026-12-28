"""job_postings.source: coawp's and CareerKernel's lists

Two more public lists a posting can come from (app/scraper/lists.py,
docs/job-pipeline.md).

Revision ID: d7b3f0c8a915
Revises: c5f1a8d3e726
Create Date: 2026-12-28 14:00:00.000000

"""
from collections.abc import Sequence

from alembic import op

revision: str = 'd7b3f0c8a915'
down_revision: str | Sequence[str] | None = 'c5f1a8d3e726'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.drop_constraint('job_postings_source', 'job_postings', type_='check')
    op.create_check_constraint(
        'job_postings_source', 'job_postings',
        "source IS NULL OR source IN ('simplify', 'speedyapply', 'coawp', 'careerkernel', 'jobright')",
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("UPDATE job_postings SET source = 'simplify' WHERE source IN ('coawp', 'careerkernel')")
    op.drop_constraint('job_postings_source', 'job_postings', type_='check')
    op.create_check_constraint(
        'job_postings_source', 'job_postings',
        "source IS NULL OR source IN ('simplify', 'speedyapply', 'jobright')",
    )
