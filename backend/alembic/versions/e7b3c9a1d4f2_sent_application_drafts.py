"""sent_applications drafts and cover letters

Answers kept while an application is in progress (`draft`, true until the
final copy replaces them; old rows are final) and the cover letter the form
took, frozen with the sent application (`cover_letter_name`,
`cover_letter_text`). Only new columns with defaults or nulls, so the code
running before it never meets them; the new code's save and read answer 500
without it.

Revision ID: e7b3c9a1d4f2
Revises: c8e4a7d2f915
Create Date: 2026-12-15 16:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'e7b3c9a1d4f2'
down_revision: str | Sequence[str] | None = 'c8e4a7d2f915'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('sent_applications', sa.Column('draft', sa.Boolean(), server_default=sa.false(), nullable=False))
    op.add_column('sent_applications', sa.Column('cover_letter_name', sa.Text(), nullable=True))
    op.add_column('sent_applications', sa.Column('cover_letter_text', sa.Text(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('sent_applications', 'cover_letter_text')
    op.drop_column('sent_applications', 'cover_letter_name')
    op.drop_column('sent_applications', 'draft')
