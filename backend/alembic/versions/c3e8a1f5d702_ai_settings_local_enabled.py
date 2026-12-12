"""ai_settings.local_enabled

Local AI (the stack's Ollama) is off until a user turns it on in Settings >
AI Models (docs/ai-models.md, "Local AI is off until turned on"). A stack
that already picked a model keeps local AI on.

Revision ID: c3e8a1f5d702
Revises: e4b7c2a9d1f3
Create Date: 2026-12-12 09:30:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'c3e8a1f5d702'
down_revision: str | Sequence[str] | None = 'e4b7c2a9d1f3'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'ai_settings',
        sa.Column('local_enabled', sa.Boolean(), server_default=sa.text('false'), nullable=False),
    )
    op.execute("UPDATE ai_settings SET local_enabled = true WHERE ollama_model IS NOT NULL")


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('ai_settings', 'local_enabled')
