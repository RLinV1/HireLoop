"""gmail_connections: each applicant's own Gmail for notifications

Revision ID: b3e9d1f04a27
Revises: a16dd9dcd8ee
Create Date: 2026-12-10 06:30:00.000000

One row per applicant who connected Gmail in Settings > Notifications
(docs/gmail-notifications.md). `secret` holds a Fernet token of an app
password or an OAuth refresh token, never plain text. A new table, so old
code ignores it; apply it before running code that has the Gmail routes.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'b3e9d1f04a27'
down_revision: Union[str, Sequence[str], None] = 'a16dd9dcd8ee'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'gmail_connections',
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('method', sa.String(length=8), nullable=False),
        sa.Column('address', sa.String(length=320), nullable=False),
        sa.Column('secret', sa.Text(), nullable=False),
        sa.Column('notify_submitted', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('notify_needs_input', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('notify_errors', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('last_sent_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('last_error', sa.String(length=300), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("method IN ('smtp', 'oauth')", name='gmail_connections_method_check'),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('applicant_id'),
    )
    op.execute('ALTER TABLE public.gmail_connections ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('gmail_connections')
