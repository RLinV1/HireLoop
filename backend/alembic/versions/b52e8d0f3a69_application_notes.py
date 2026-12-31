"""application notes

Revision ID: b52e8d0f3a69
Revises: f96c2b4d7e03
Create Date: 2026-12-30 20:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'b52e8d0f3a69'
down_revision: str | Sequence[str] | None = 'f96c2b4d7e03'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('job_applications', sa.Column('notes', sa.Text(), nullable=True))
    op.create_check_constraint(
        'job_applications_notes_length', 'job_applications', 'char_length(notes) <= 5000')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('job_applications_notes_length', 'job_applications', type_='check')
    op.drop_column('job_applications', 'notes')
