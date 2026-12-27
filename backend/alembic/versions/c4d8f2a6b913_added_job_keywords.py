"""each applicant's own keywords for a job they added

`job_applications.keywords` and `keywords_hash`: Tailor's keywords for an added
job, read from the title and description of the person who added it. The
posting's own cache is shared by everyone who adds its link, so an added job
never uses it (ADR 0008).

Revision ID: c4d8f2a6b913
Revises: b9e4c1a7d358
Create Date: 2026-12-27 12:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = 'c4d8f2a6b913'
down_revision: str | Sequence[str] | None = 'b9e4c1a7d358'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column('job_applications', sa.Column('keywords', postgresql.JSONB(), nullable=True))
    op.add_column('job_applications', sa.Column('keywords_hash', sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column('job_applications', 'keywords_hash')
    op.drop_column('job_applications', 'keywords')
