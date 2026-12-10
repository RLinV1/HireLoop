"""ai_settings and ai_preferences

The stack's chosen local model (one row) and each applicant's choice of
writer for answers and cover letters (app/models/ai_settings.py).

Revision ID: a7c3e9f1b2d4
Revises: e5d8a2c47f19
Create Date: 2026-12-10 09:30:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'a7c3e9f1b2d4'
down_revision: str | Sequence[str] | None = 'e5d8a2c47f19'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'ai_settings',
        sa.Column('id', sa.SmallInteger(), server_default=sa.text('1'), nullable=False),
        sa.Column('ollama_model', sa.String(length=200), nullable=True),
        sa.Column('updated_by', sa.Uuid(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint('id = 1', name='ai_settings_one_row'),
        sa.ForeignKeyConstraint(['updated_by'], ['applicant_profiles.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table(
        'ai_preferences',
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('writer', sa.String(length=8), server_default=sa.text("'local'"), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("writer IN ('local', 'claude')", name='ai_preferences_writer_check'),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('applicant_id'),
    )
    # By hand: autogenerate never emits RLS (alembic/CLAUDE.md). ENABLE, never FORCE.
    op.execute('ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY')
    op.execute('ALTER TABLE public.ai_preferences ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('ai_preferences')
    op.drop_table('ai_settings')
