"""ai_keys

Each applicant's own Anthropic or OpenAI API key, sealed, for drafting the
extension's written answers on their own account (app/models/ai_settings.py,
app/services/ai_keys.py).

Revision ID: b9d2f4a6c813
Revises: c3e8a1f5d702
Create Date: 2026-12-13 01:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'b9d2f4a6c813'
down_revision: str | Sequence[str] | None = 'c3e8a1f5d702'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'ai_keys',
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('provider', sa.String(length=10), nullable=False),
        sa.Column('sealed', sa.LargeBinary(), nullable=False),
        sa.Column('hint', sa.String(length=4), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("provider IN ('anthropic', 'openai')", name='ai_keys_provider_check'),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('applicant_id'),
    )
    # By hand: autogenerate never emits RLS (alembic/CLAUDE.md). ENABLE, never FORCE.
    op.execute('ALTER TABLE public.ai_keys ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('ai_keys')
