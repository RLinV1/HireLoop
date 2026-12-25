"""date tiktok postings from their ids

Revision ID: d41a7c93e5b2
Revises: c8e2f4a7b915
Create Date: 2026-12-24

"""
from typing import Sequence, Union

from alembic import op

revision: str = "d41a7c93e5b2"
down_revision: Union[str, Sequence[str], None] = "c8e2f4a7b915"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """TikTok postings were stored with no date. Their id holds it, and the
    import never sends again those older than two weeks."""
    op.execute(
        r"""
        UPDATE job_postings
        SET posted_at = to_timestamp(substring(apply_url from '[0-9]{19}$')::bigint >> 32),
            updated_at = now()
        WHERE posted_at IS NULL
          AND company_id IS NULL
          AND added_by_student = FALSE
          AND apply_url ~ '^https://(lifeattiktok|joinbytedance)\.com/search/[0-8][0-9]{18}$'
          AND to_timestamp(substring(apply_url from '[0-9]{19}$')::bigint >> 32)
              BETWEEN TIMESTAMPTZ '2015-01-01+00' AND now()
        """
    )


def downgrade() -> None:
    """The dates stay: nothing tells them apart from ones a read set."""
