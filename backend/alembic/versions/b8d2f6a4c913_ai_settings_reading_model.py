"""ai_settings.reading_model

Resume reading's own local model (Settings > AI Models, "Resume Reading");
null reads with the stack's chosen model (app/models/ai_settings.py).

Revision ID: b8d2f6a4c913
Revises: f2b7c4e9a1d6
Create Date: 2026-12-11 19:30:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'b8d2f6a4c913'
down_revision: str | Sequence[str] | None = 'f2b7c4e9a1d6'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('ai_settings', sa.Column('reading_model', sa.String(length=200), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('ai_settings', 'reading_model')
