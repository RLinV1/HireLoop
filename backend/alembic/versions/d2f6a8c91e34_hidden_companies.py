"""hidden_companies (issue #364)

The companies an applicant hid: their jobs leave the Jobs page, top matches,
Swipe, the daily digest and Auto Apply's matches. `name` is kept so Settings
can list a company that has no open job left. Apply it before the deploy: the
Jobs page reads this table for every signed-in applicant.

Revision ID: d2f6a8c91e34
Revises: b3d7a1c95e42
Create Date: 2026-12-25 21:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'd2f6a8c91e34'
down_revision: str | Sequence[str] | None = 'b3d7a1c95e42'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        'hidden_companies',
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('company_key', sa.String(length=200), nullable=False),
        sa.Column('name', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('applicant_id', 'company_key'),
    )
    op.execute('ALTER TABLE public.hidden_companies ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    op.drop_table('hidden_companies')
