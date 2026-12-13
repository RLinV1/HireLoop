"""claude_requests.resume_kind, resume_id

The resume a form sent to Claude gets (docs/extension-resume.md): the one
picked in the extension, so Claude answers from that resume's entries and
skills. No foreign key: the id names an upload or a built resume, by
`resume_kind`. A resume deleted later just stops matching, and Claude reads
the whole profile.

Revision ID: a9d3e6c2f418
Revises: c3e8a1f5d702
Create Date: 2026-12-13 02:30:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'a9d3e6c2f418'
down_revision: str | Sequence[str] | None = 'c3e8a1f5d702'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('claude_requests', sa.Column('resume_kind', sa.Text(), nullable=True))
    op.add_column('claude_requests', sa.Column('resume_id', sa.Uuid(), nullable=True))
    op.create_check_constraint(
        'claude_requests_resume_kind', 'claude_requests', "resume_kind IN ('uploaded', 'built')"
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('claude_requests_resume_kind', 'claude_requests', type_='check')
    op.drop_column('claude_requests', 'resume_id')
    op.drop_column('claude_requests', 'resume_kind')
