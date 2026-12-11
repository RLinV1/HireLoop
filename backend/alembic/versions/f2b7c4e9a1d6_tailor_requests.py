"""tailor_requests

Tailor runs written by the applicant's own Claude over MCP
(app/models/tailor_requests.py, docs/tailor_resume.md).

Revision ID: f2b7c4e9a1d6
Revises: d5a8f2c1e703
Create Date: 2026-12-11 05:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'f2b7c4e9a1d6'
down_revision: str | Sequence[str] | None = 'd5a8f2c1e703'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'tailor_requests',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('job_posting_id', sa.Uuid(), nullable=False),
        sa.Column('built_resume_id', sa.Uuid(), nullable=True),
        sa.Column('uploaded_resume_id', sa.Uuid(), nullable=True),
        sa.Column('skills', postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'[]'::jsonb"),
                  nullable=False),
        sa.Column('prompt', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('handles', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('status', sa.Text(), server_default=sa.text("'pending'"), nullable=False),
        sa.Column('error', sa.Text(), nullable=True),
        sa.Column('result', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('answered_at', sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("status IN ('pending', 'done', 'failed')", name='tailor_requests_status_check'),
        sa.CheckConstraint('(built_resume_id IS NULL) <> (uploaded_resume_id IS NULL)',
                           name='tailor_requests_one_source_check'),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['job_posting_id'], ['job_postings.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['built_resume_id'], ['built_resumes.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['uploaded_resume_id'], ['resumes.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_tailor_requests_applicant_id', 'tailor_requests', ['applicant_id'])
    # By hand: autogenerate never emits RLS (alembic/CLAUDE.md). ENABLE, never FORCE.
    op.execute('ALTER TABLE public.tailor_requests ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_tailor_requests_applicant_id', table_name='tailor_requests')
    op.drop_table('tailor_requests')
