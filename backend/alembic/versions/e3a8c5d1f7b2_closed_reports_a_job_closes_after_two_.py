"""closed_reports: a job closes after two students report it

Revision ID: e3a8c5d1f7b2
Revises: c9d4e7f1a263
Create Date: 2026-12-31 17:42:57.499325

One row per (job, applicant) whose batch tab found the job closed. A posting
closes only once two different students have reported it, so one student's
report (or one misread page) no longer hides a shared job from everyone
(auto_apply/queries.py, close_posting). A new table, so old code ignores it
and it is safe to apply before or after the deploy.

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e3a8c5d1f7b2'
down_revision: Union[str, Sequence[str], None] = 'c9d4e7f1a263'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'closed_reports',
        sa.Column('job_id', sa.Uuid(), nullable=False),
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('reported_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['job_id'], ['job_postings.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('job_id', 'applicant_id'),
    )
    op.create_index(op.f('ix_closed_reports_applicant_id'), 'closed_reports', ['applicant_id'], unique=False)
    op.execute('ALTER TABLE public.closed_reports ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_closed_reports_applicant_id'), table_name='closed_reports')
    op.drop_table('closed_reports')
