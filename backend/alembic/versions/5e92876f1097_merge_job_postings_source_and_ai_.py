"""merge job_postings_source and ai_settings_reading_model

Revision ID: 5e92876f1097
Revises: a7c3e9f1b250, b8d2f6a4c913
Create Date: 2026-12-12 00:13:44.514855

"""
from collections.abc import Sequence

# revision identifiers, used by Alembic.
revision: str = '5e92876f1097'
down_revision: str | Sequence[str] | None = ('a7c3e9f1b250', 'b8d2f6a4c913')
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""


def downgrade() -> None:
    """Downgrade schema."""
