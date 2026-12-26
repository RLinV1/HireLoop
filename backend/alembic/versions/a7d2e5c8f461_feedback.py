"""feedback

`feedback` holds what people send from the Feedback page, for the admins. A
row goes with its account.

Revision ID: a7d2e5c8f461
Revises: e4a9c2f7b135
Create Date: 2026-12-26 18:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'a7d2e5c8f461'
down_revision: str | Sequence[str] | None = 'e4a9c2f7b135'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'feedback',
        sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('kind', sa.String(length=16), nullable=False),
        sa.Column('message', sa.String(length=2000), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('done_at', sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("kind IN ('problem', 'idea', 'other')", name='feedback_kind_check'),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_feedback_applicant_id'), 'feedback', ['applicant_id'])
    op.create_index(op.f('ix_feedback_created_at'), 'feedback', ['created_at'])
    op.execute('ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('feedback')
