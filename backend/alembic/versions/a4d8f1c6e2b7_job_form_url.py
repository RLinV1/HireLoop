"""job_postings form_url

The application form an employer's own job list names when the posting is on
its careers site (iCIMS behind a Jibe site), which auto apply opens. Only a
nullable column and an index on the rows that have one, so the code running
before it never meets them; the new code's reads and import need it.

Clears the saved fingerprint of each Jibe board, so its next read imports its
postings again and fills the column, not only once its list of jobs changes.

Revision ID: a4d8f1c6e2b7
Revises: e7b3c9a1d4f2
Create Date: 2026-12-17 00:30:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'a4d8f1c6e2b7'
down_revision: str | Sequence[str] | None = 'e7b3c9a1d4f2'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('job_postings', sa.Column('form_url', sa.Text(), nullable=True))
    op.create_index(
        'job_postings_form_url_idx', 'job_postings', ['form_url'],
        postgresql_where=sa.text('form_url IS NOT NULL'),
    )
    op.execute(
        "UPDATE scraper_schedules SET fingerprint = NULL, unchanged_reads = 0, fingerprint_until = NULL"
        " WHERE ats = 'jibe'"
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('job_postings_form_url_idx', table_name='job_postings')
    op.drop_column('job_postings', 'form_url')
