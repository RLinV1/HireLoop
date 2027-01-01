"""job_postings: closed because its link is gone, or by an admin

Revision ID: f5b9d2c8e641
Revises: d4a8c1e7f352
Create Date: 2027-01-01 00:00:00.000000

"""
from collections.abc import Sequence

from alembic import op

revision: str = 'f5b9d2c8e641'
down_revision: str | Sequence[str] | None = 'd4a8c1e7f352'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.drop_constraint('job_postings_closed_reason', 'job_postings', type_='check')
    op.create_check_constraint(
        'job_postings_closed_reason', 'job_postings',
        "closed_reason IS NULL OR closed_reason IN"
        " ('gone_from_board','board_gone','filtered_out','replaced','unknown','link_gone','closed_by_admin')")


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("UPDATE job_postings SET closed_reason = 'unknown'"
               " WHERE closed_reason IN ('link_gone', 'closed_by_admin')")
    op.drop_constraint('job_postings_closed_reason', 'job_postings', type_='check')
    op.create_check_constraint(
        'job_postings_closed_reason', 'job_postings',
        "closed_reason IS NULL OR closed_reason IN"
        " ('gone_from_board','board_gone','filtered_out','replaced','unknown')")
