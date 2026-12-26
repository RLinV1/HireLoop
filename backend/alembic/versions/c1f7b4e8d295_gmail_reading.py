"""gmail reading

`gmail_connections` gains the switch for suggested stage changes and when the
inbox was last read (services/gmail_reading.py). `application_events` gains
the email a suggestion came from, unique per applicant so one email is
never suggested twice.

Revision ID: c1f7b4e8d295
Revises: a7d3e9c5f284
Create Date: 2026-12-25 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'c1f7b4e8d295'
down_revision: str | Sequence[str] | None = 'a7d3e9c5f284'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('gmail_connections', sa.Column(
        'read_replies', sa.Boolean(), server_default=sa.text('false'), nullable=False))
    op.add_column('gmail_connections', sa.Column('read_checked_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('gmail_connections', sa.Column('read_through', sa.DateTime(timezone=True), nullable=True))
    op.add_column('gmail_connections', sa.Column('read_error', sa.String(length=300), nullable=True))
    op.add_column('application_events', sa.Column('gmail_message_id', sa.Text(), nullable=True))
    op.add_column('application_events', sa.Column('sender', sa.Text(), nullable=True))
    op.create_index(
        'application_events_gmail_message_idx', 'application_events', ['applicant_id', 'gmail_message_id'],
        unique=True, postgresql_where=sa.text('gmail_message_id IS NOT NULL'))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('application_events_gmail_message_idx', table_name='application_events')
    op.drop_column('application_events', 'sender')
    op.drop_column('application_events', 'gmail_message_id')
    op.drop_column('gmail_connections', 'read_error')
    op.drop_column('gmail_connections', 'read_through')
    op.drop_column('gmail_connections', 'read_checked_at')
    op.drop_column('gmail_connections', 'read_replies')
