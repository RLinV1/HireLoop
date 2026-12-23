"""linkedin_connections

The applicant's own imported LinkedIn connections (Connections.csv), one row a
person, deleted with the account. A new table only, so the code running before
it never meets it. RLS with no policies, as every table.

Revision ID: a2f02dd79159
Revises: b6e1f0a39c52
Create Date: 2026-12-22 00:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'a2f02dd79159'
down_revision: str | Sequence[str] | None = 'b6e1f0a39c52'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'linkedin_connections',
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('position_in_file', sa.Integer(), autoincrement=False, nullable=False),
        sa.Column('name', sa.Text(), nullable=False),
        sa.Column('profile_url', sa.Text(), nullable=True),
        sa.Column('company', sa.Text(), nullable=False),
        sa.Column('company_key', sa.Text(), nullable=False),
        sa.Column('position', sa.Text(), nullable=False),
        sa.Column('connected_on', sa.Date(), nullable=True),
        sa.Column('imported_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('applicant_id', 'position_in_file'),
    )
    op.create_index('linkedin_connections_company_idx', 'linkedin_connections', ['applicant_id', 'company_key'])
    op.execute('ALTER TABLE public.linkedin_connections ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('linkedin_connections_company_idx', table_name='linkedin_connections')
    op.drop_table('linkedin_connections')
