"""site_account_reveals

Audit trail of each time a saved job-site password is sent in the clear
(app/models/site_accounts.py, app/routers/site_accounts.py).

Revision ID: c4d9e1a7b602
Revises: a7c3e9f1b2d4
Create Date: 2026-12-10 11:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'c4d9e1a7b602'
down_revision: str | Sequence[str] | None = 'a7c3e9f1b2d4'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'site_account_reveals',
        sa.Column('id', sa.Uuid(), server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('applicant_id', sa.Uuid(), nullable=False),
        sa.Column('account_id', sa.Uuid(), nullable=False),
        sa.Column('endpoint', sa.String(length=20), nullable=False),
        sa.Column('client', sa.String(length=20), nullable=False),
        sa.Column('revealed_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['applicant_id'], ['applicant_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_site_account_reveals_account_id_revealed_at', 'site_account_reveals', ['account_id', 'revealed_at'])
    op.create_index('ix_site_account_reveals_applicant_id_revealed_at', 'site_account_reveals', ['applicant_id', 'revealed_at'])
    # By hand: autogenerate never emits RLS (alembic/CLAUDE.md). ENABLE, never FORCE.
    op.execute('ALTER TABLE public.site_account_reveals ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_site_account_reveals_applicant_id_revealed_at', table_name='site_account_reveals')
    op.drop_index('ix_site_account_reveals_account_id_revealed_at', table_name='site_account_reveals')
    op.drop_table('site_account_reveals')
