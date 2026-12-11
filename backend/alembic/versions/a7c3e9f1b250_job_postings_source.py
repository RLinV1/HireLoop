"""job_postings.source

Which public list a posting came from, when it came from one: 'simplify' or
'jobright' (app/scraper/lists.py, docs/job-pipeline.md). NULL for a posting
read from the employer's own job board and for a company's own job.

Revision ID: a7c3e9f1b250
Revises: f2b7c4e9a1d6
Create Date: 2026-12-11 19:30:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'a7c3e9f1b250'
down_revision: str | Sequence[str] | None = 'f2b7c4e9a1d6'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('job_postings', sa.Column('source', sa.Text(), nullable=True))
    op.create_check_constraint(
        'job_postings_source', 'job_postings', "source IS NULL OR source IN ('simplify', 'jobright')"
    )
    # The list step reads and closes its own postings by source each round.
    op.create_index(
        'job_postings_source_idx', 'job_postings', ['source'],
        postgresql_where=sa.text('source IS NOT NULL'),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('job_postings_source_idx', table_name='job_postings')
    op.drop_constraint('job_postings_source', 'job_postings', type_='check')
    op.drop_column('job_postings', 'source')
