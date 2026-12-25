"""job_postings.first_listed_at and relisted_at (issue #327)

A job an employer or a public list put up again: the first day it was listed
and the newest day it was listed again. Both are NULL for a job with one known
date. Two nullable columns rewrite no rows. Jobs already relisted before this
stay NULL: their first date was not kept. Apply it before the deploy.

Revision ID: b4d8f1a63c27
Revises: a9c4e2f7b1d8
Create Date: 2026-12-25 20:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'b4d8f1a63c27'
down_revision: str | Sequence[str] | None = 'a9c4e2f7b1d8'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column('job_postings', sa.Column('first_listed_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('job_postings', sa.Column('relisted_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column('job_postings', 'relisted_at')
    op.drop_column('job_postings', 'first_listed_at')
