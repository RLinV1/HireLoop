"""merge job_postings_source and ai_settings_reading_model

Revision ID: 5e92876f1097
Revises: a7c3e9f1b250, b8d2f6a4c913
Create Date: 2026-12-12 00:13:44.514855

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '5e92876f1097'
down_revision: Union[str, Sequence[str], None] = ('a7c3e9f1b250', 'b8d2f6a4c913')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
