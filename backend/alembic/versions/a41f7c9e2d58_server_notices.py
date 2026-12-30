"""server notices

Revision ID: a41f7c9e2d58
Revises: c38b462b2e0d
Create Date: 2026-12-28 21:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'a41f7c9e2d58'
down_revision: str | Sequence[str] | None = 'c38b462b2e0d'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

KINDS = ('notify_submitted', 'notify_needs_input', 'notify_errors')


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('gmail_connections', sa.Column(
        'can_send', sa.Boolean(), server_default=sa.text('true'), nullable=False))
    for kind in KINDS:
        op.add_column('applicant_profiles', sa.Column(
            kind, sa.Boolean(), server_default=sa.text('false'), nullable=False))
    op.execute(
        'UPDATE applicant_profiles SET notify_submitted = g.notify_submitted,'
        ' notify_needs_input = g.notify_needs_input, notify_errors = g.notify_errors'
        ' FROM gmail_connections g WHERE g.applicant_id = applicant_profiles.id')


def downgrade() -> None:
    """Downgrade schema."""
    for kind in reversed(KINDS):
        op.drop_column('applicant_profiles', kind)
    op.drop_column('gmail_connections', 'can_send')
