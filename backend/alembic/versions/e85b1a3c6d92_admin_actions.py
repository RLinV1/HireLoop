"""admin actions

`admin_actions` holds one row for each thing an admin did to an account or a
waitlist request. The emails are copies, so a row still reads after either
account is gone.

Revision ID: e85b1a3c6d92
Revises: a41f7c9e2d58
Create Date: 2026-12-30 22:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'e85b1a3c6d92'
down_revision: str | Sequence[str] | None = 'a41f7c9e2d58'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'admin_actions',
        sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('admin_id', sa.Uuid(), nullable=True),
        sa.Column('admin_email', sa.Text(), nullable=False),
        sa.Column('action', sa.String(length=32), nullable=False),
        sa.Column('account_email', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint(
            "action IN ('made_admin', 'revoked_admin', 'deleted_account', 'approved_request', 'declined_request')",
            name='admin_actions_action_check',
        ),
        sa.ForeignKeyConstraint(['admin_id'], ['applicant_profiles.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_admin_actions_admin_id'), 'admin_actions', ['admin_id'])
    op.create_index(op.f('ix_admin_actions_created_at'), 'admin_actions', ['created_at'])
    op.execute('ALTER TABLE public.admin_actions ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('admin_actions')
