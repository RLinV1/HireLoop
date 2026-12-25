"""company_follows

Revision ID: a9c4e2f7b1d8
Revises: d3a7f5c1e842
Create Date: 2026-12-25 12:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = 'a9c4e2f7b1d8'
down_revision: str | Sequence[str] | None = 'd3a7f5c1e842'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        'company_follows',
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('company_key', sa.String(length=200), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('seen_job_ids', postgresql.ARRAY(sa.Uuid()), server_default=sa.text("'{}'::uuid[]"), nullable=False),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('applicant_id', 'company_key'),
    )
    op.execute('ALTER TABLE public.company_follows ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    op.drop_table('company_follows')
