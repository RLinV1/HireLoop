"""cover_letters

The cover-letter library: uploaded, typed, local-model and Claude letters
(app/models/cover_letters.py, docs/cover_letters.md).

Revision ID: d5a8f2c1e703
Revises: c4d9e1a7b602
Create Date: 2026-12-10 14:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'd5a8f2c1e703'
down_revision: str | Sequence[str] | None = 'c4d9e1a7b602'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'cover_letters',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.Text(), nullable=False),
        sa.Column('source', sa.Text(), nullable=False),
        sa.Column('job_id', sa.Uuid(), nullable=True),
        sa.Column('company', sa.Text(), nullable=True),
        sa.Column('title', sa.Text(), nullable=True),
        sa.Column('page_url', sa.Text(), nullable=True),
        sa.Column('text', sa.Text(), server_default='', nullable=False),
        sa.Column('text_hash', sa.Text(), nullable=True),
        sa.Column('storage_path', sa.Text(), nullable=True),
        sa.Column('filename', sa.Text(), nullable=True),
        sa.Column('is_default', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('edited', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('status', sa.Text(), server_default='ready', nullable=False),
        sa.Column('error', sa.Text(), nullable=True),
        sa.Column('claude_request_id', sa.Uuid(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("source IN ('upload', 'ollama', 'claude', 'own')", name='cover_letters_source_check'),
        sa.CheckConstraint("status IN ('ready', 'pending', 'failed')", name='cover_letters_status_check'),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['job_id'], ['job_postings.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['claude_request_id'], ['claude_requests.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_cover_letters_applicant_id', 'cover_letters', ['applicant_id'])
    op.create_index('ix_cover_letters_job_id', 'cover_letters', ['job_id'])
    op.create_index('cover_letters_text_hash_key', 'cover_letters', ['applicant_id', 'text_hash'],
                    unique=True, postgresql_where=sa.text('text_hash IS NOT NULL'))
    op.create_index('cover_letters_one_default', 'cover_letters', ['applicant_id'],
                    unique=True, postgresql_where=sa.text('is_default'))
    op.create_index('cover_letters_claude_request_key', 'cover_letters', ['claude_request_id'],
                    unique=True, postgresql_where=sa.text('claude_request_id IS NOT NULL'))
    # By hand: autogenerate never emits RLS (alembic/CLAUDE.md). ENABLE, never FORCE.
    op.execute('ALTER TABLE public.cover_letters ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('cover_letters_claude_request_key', table_name='cover_letters')
    op.drop_index('cover_letters_one_default', table_name='cover_letters')
    op.drop_index('cover_letters_text_hash_key', table_name='cover_letters')
    op.drop_index('ix_cover_letters_job_id', table_name='cover_letters')
    op.drop_index('ix_cover_letters_applicant_id', table_name='cover_letters')
    op.drop_table('cover_letters')
