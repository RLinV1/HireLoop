"""job reports: a reason, and the job the person would keep

Revision ID: c6f2a9d4e1b8
Revises: a4e8c1d7b265
Create Date: 2026-12-31 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = 'c6f2a9d4e1b8'
down_revision: str | Sequence[str] | None = 'a4e8c1d7b265'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('duplicate_reports', sa.Column(
        'reason', sa.Text(), server_default=sa.text("'duplicate'"), nullable=False))
    op.add_column('duplicate_reports', sa.Column('keep_id', sa.Uuid(), nullable=True))
    op.create_check_constraint(
        'duplicate_reports_reason_check', 'duplicate_reports',
        "reason IN ('duplicate', 'closed', 'broken_link', 'wrong_details', 'scam', 'other')")
    op.create_foreign_key(
        'duplicate_reports_keep_id_fkey', 'duplicate_reports', 'job_postings', ['keep_id'], ['id'],
        ondelete='SET NULL')
    op.create_index('duplicate_reports_keep_idx', 'duplicate_reports', ['keep_id'])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('duplicate_reports_keep_idx', table_name='duplicate_reports')
    op.drop_constraint('duplicate_reports_keep_id_fkey', 'duplicate_reports', type_='foreignkey')
    op.drop_constraint('duplicate_reports_reason_check', 'duplicate_reports', type_='check')
    op.drop_column('duplicate_reports', 'keep_id')
    op.drop_column('duplicate_reports', 'reason')
