"""applicant last seen

`applicant_profiles.last_seen_at` is when the account last called the API, for
the Admin page's online and active totals.

Revision ID: e4a9c2f7b135
Revises: d8f3a1c6b527
Create Date: 2026-12-26 12:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'e4a9c2f7b135'
down_revision: str | Sequence[str] | None = 'd8f3a1c6b527'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('applicant_profiles', sa.Column('last_seen_at', sa.DateTime(timezone=True), nullable=True))
    op.create_index(op.f('ix_applicant_profiles_last_seen_at'), 'applicant_profiles', ['last_seen_at'])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_applicant_profiles_last_seen_at'), table_name='applicant_profiles')
    op.drop_column('applicant_profiles', 'last_seen_at')
