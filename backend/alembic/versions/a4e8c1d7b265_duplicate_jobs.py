"""duplicate jobs: reports, merges and what a restore needs

Revision ID: a4e8c1d7b265
Revises: e3a8c5d1f7b2
Create Date: 2026-12-31 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = 'a4e8c1d7b265'
down_revision: str | Sequence[str] | None = 'e3a8c5d1f7b2'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = ('duplicate_reports', 'duplicate_report_jobs', 'job_merges', 'job_merge_people')


def _id() -> sa.Column:
    return sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False)


def _created() -> sa.Column:
    return sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False)


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('job_postings', sa.Column('merged_into', sa.Uuid(), nullable=True))
    op.create_foreign_key(
        'job_postings_merged_into_fkey', 'job_postings', 'job_postings', ['merged_into'], ['id'], ondelete='SET NULL')
    op.create_index(
        'job_postings_merged_into_idx', 'job_postings', ['merged_into'],
        postgresql_where=sa.text('merged_into IS NOT NULL'))
    op.create_table(
        'duplicate_reports',
        _id(),
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('job_id', sa.Uuid(), nullable=False),
        sa.Column('note', sa.Text(), nullable=True),
        sa.Column('status', sa.Text(), server_default=sa.text("'open'"), nullable=False),
        _created(),
        sa.CheckConstraint("status IN ('open', 'merged', 'dismissed')", name='duplicate_reports_status_check'),
        sa.CheckConstraint('char_length(note) <= 500', name='duplicate_reports_note_length'),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['job_id'], ['job_postings.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('duplicate_reports_job_idx', 'duplicate_reports', ['job_id'])
    op.create_index(
        'duplicate_reports_one_open', 'duplicate_reports', ['applicant_id', 'job_id'], unique=True,
        postgresql_where=sa.text("status = 'open'"))
    op.create_table(
        'duplicate_report_jobs',
        sa.Column('report_id', sa.Uuid(), nullable=False),
        sa.Column('job_id', sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(['report_id'], ['duplicate_reports.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['job_id'], ['job_postings.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('report_id', 'job_id'),
    )
    op.create_index('duplicate_report_jobs_job_idx', 'duplicate_report_jobs', ['job_id'])
    op.create_table(
        'job_merges',
        _id(),
        sa.Column('kept_id', sa.Uuid(), nullable=False),
        sa.Column('dropped_id', sa.Uuid(), nullable=False),
        sa.Column('admin_id', sa.Uuid(), nullable=True),
        sa.Column('was_status', postgresql.ENUM(name='job_post_status', create_type=False), nullable=False),
        sa.Column('was_closes_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('was_closed_reason', sa.Text(), nullable=True),
        _created(),
        sa.Column('restored_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['kept_id'], ['job_postings.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['dropped_id'], ['job_postings.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['admin_id'], ['applicant_profiles.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    for column in ('kept_id', 'dropped_id', 'admin_id', 'created_at'):
        op.create_index(f'job_merges_{column}_idx', 'job_merges', [column])
    op.create_table(
        'job_merge_people',
        sa.Column('merge_id', sa.Uuid(), nullable=False),
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('before', postgresql.JSONB(), nullable=False),
        sa.ForeignKeyConstraint(['merge_id'], ['job_merges.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('merge_id', 'applicant_id'),
    )
    op.create_index('job_merge_people_applicant_idx', 'job_merge_people', ['applicant_id'])
    for table in TABLES:
        op.execute(f'ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    for table in reversed(TABLES):
        op.drop_table(table)
    op.drop_index('job_postings_merged_into_idx', table_name='job_postings')
    op.drop_constraint('job_postings_merged_into_fkey', 'job_postings', type_='foreignkey')
    op.drop_column('job_postings', 'merged_into')
