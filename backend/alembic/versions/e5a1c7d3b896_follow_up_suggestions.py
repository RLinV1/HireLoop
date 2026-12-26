"""follow-up suggestions

`job_applications.follow_up_dismissed_at`: when the applicant settled the
suggestion to follow up on a quiet application, so it is made once.
`applicant_profiles.follow_up_days`: days without news before a suggestion,
0 for none.

Revision ID: e5a1c7d3b896
Revises: d2f6a8c91e34
Create Date: 2026-12-25 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'e5a1c7d3b896'
down_revision: str | Sequence[str] | None = 'd2f6a8c91e34'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('job_applications', sa.Column('follow_up_dismissed_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column(
        'applicant_profiles',
        sa.Column('follow_up_days', sa.SmallInteger(), server_default=sa.text('14'), nullable=False),
    )
    op.create_check_constraint(
        'applicant_profiles_follow_up_days', 'applicant_profiles', 'follow_up_days BETWEEN 0 AND 60'
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('applicant_profiles_follow_up_days', 'applicant_profiles', type_='check')
    op.drop_column('applicant_profiles', 'follow_up_days')
    op.drop_column('job_applications', 'follow_up_dismissed_at')
