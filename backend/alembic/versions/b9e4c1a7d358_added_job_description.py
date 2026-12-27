"""each applicant's own description of a job they added

`job_applications.description`: the text an applicant sent with a job they
added by link. An added posting is shared by everyone who adds its link, so the
text stays on the application of the person who sent it (ADR 0008).

Revision ID: b9e4c1a7d358
Revises: d7e2b9c4a610
Create Date: 2026-12-27 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'b9e4c1a7d358'
down_revision: str | Sequence[str] | None = 'd7e2b9c4a610'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column('job_applications', sa.Column('description', sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column('job_applications', 'description')
