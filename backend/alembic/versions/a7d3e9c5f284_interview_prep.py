"""interview prep

`job_applications.interview_prep`: the questions prepared for one
application's interview, each with the ids of the applicant's own
experiences that answer it (services/interview_prep.py). NULL until written.

Revision ID: a7d3e9c5f284
Revises: b4d8f1a63c27
Create Date: 2026-12-25 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = 'a7d3e9c5f284'
down_revision: str | Sequence[str] | None = 'b4d8f1a63c27'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('job_applications', sa.Column('interview_prep', postgresql.JSONB(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('job_applications', 'interview_prep')
